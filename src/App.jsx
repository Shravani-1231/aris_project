
import { useEffect, useState } from "react";

import {
  LayoutDashboard,
  Search,
  ChartNoAxesCombined,
  BookOpen,
  Quote,
  Info,
  Bell,
  ChevronDown,
  ArrowUpRight,
  FileText,
  Users,
  Globe,
  Menu,
  X,
  Sparkles,
  ExternalLink,
  Filter,
  Copy,
  Download,
  Trash2,
  Bookmark
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from "recharts";

const COLORS = ["#315CE8", "#16A085"];

// OpenAlex API configuration
const OPENALEX_URL = "https://api.openalex.org/works";

// Convert OpenAlex data into ARIS format
function formatPaper(work) {
  return {
    id: work.id,
    title: work.title || "Untitled Research Paper",
    year: work.publication_year || "Unknown",
    citations: work.cited_by_count || 0,
    openAccess: work.open_access?.is_oa || false,
    doi: work.doi || "",
    workType: work.type || "Research Work",

    authors: (work.authorships || []).map(
      (item) => item.author?.display_name || "Unknown Author"
    ),

    institutions: (work.authorships || []).flatMap(
      (item) =>
        (item.institutions || []).map((institution) => ({
          name: institution.display_name || "Unknown",
          country: institution.country_code || "Unknown"
        }))
    ),

    journal:
      work.primary_location?.source?.display_name ||
      "Publication information unavailable",

    abstract: decodeAbstract(work.abstract_inverted_index)
  };
}

// Convert OpenAlex abstract into readable text
function decodeAbstract(index) {
  if (!index) return "";

  const words = [];

  Object.entries(index).forEach(([word, positions]) => {
    positions.forEach((position) => {
      words[position] = word;
    });
  });

  return words.filter(Boolean).join(" ");
}

// APA citation generator
function makeAPA(paper) {
  const authors = paper.authors || [];

  let authorText = "Unknown Author";

  if (authors.length === 1) {
    authorText = authors[0];
  } else if (authors.length === 2) {
    authorText = `${authors[0]} & ${authors[1]}`;
  } else if (authors.length > 2) {
    authorText = `${authors[0]} et al.`;
  }

  const identifier = paper.doi || paper.id;

  return `${authorText} (${paper.year}). ${paper.title}. ${paper.journal}. ${identifier}`;
}

// BibTeX citation generator
function makeBibTeX(paper) {
  const firstAuthor = paper.authors?.[0] || "Unknown";
  const key =
    firstAuthor.replace(/[^a-zA-Z]/g, "") + paper.year;

  return `@article{${key},
  title = {${paper.title}},
  author = {${(paper.authors || []).join(" and ")}},
  year = {${paper.year}},
  journal = {${paper.journal}},
  doi = {${paper.doi || ""}}
}`;
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);

  // Keep ARIS page navigation in the browser history.
  useEffect(() => {
    if (!window.history.state?.arisPage) {
      window.history.replaceState(
        { arisPage: "Dashboard" },
        "",
        `${window.location.pathname}${window.location.search}#dashboard`
      );
    }

    const handleBrowserNavigation = () => {
      const page = window.history.state?.arisPage;
      const validPages = [
        "Dashboard",
        "Research Explorer",
        "Research Analytics",
        "Topic Comparison",
        "Research Recommendations",
        "Citation Manager",
        "My Research Library",
        "About ARIS"
      ];

      if (validPages.includes(page)) {
        setActivePage(page);
        setSelectedPaper(null);
        setMobileMenu(false);
      }
    };

    window.addEventListener("popstate", handleBrowserNavigation);
    return () => window.removeEventListener("popstate", handleBrowserNavigation);
  }, []);

  const navigateToPage = (page) => {
    if (page === activePage && !selectedPaper) {
      setMobileMenu(false);
      return;
    }

    setSelectedPaper(null);
    setActivePage(page);
    setMobileMenu(false);

    const slug = page.toLowerCase().replaceAll(" ", "-");
    window.history.pushState(
      { arisPage: page },
      "",
      `${window.location.pathname}${window.location.search}#${slug}`
    );
  };

  // Saved research papers are stored locally in this browser.
  const [savedPapers, setSavedPapers] = useState(() => {
    try {
      const stored = localStorage.getItem("aris_saved_papers");
      const parsed = stored ? JSON.parse(stored) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const persistSavedPapers = (updatedPapers) => {
    try {
      localStorage.setItem("aris_saved_papers", JSON.stringify(updatedPapers));
      setSavedPapers(updatedPapers);
    } catch {
      setError("Your browser could not save the research library. Check available site storage.");
    }
  };

  const toggleSavedPaper = (paper) => {
    const isSaved = savedPapers.some((item) => item.id === paper.id);
    const updatedPapers = isSaved
      ? savedPapers.filter((item) => item.id !== paper.id)
      : [...savedPapers, paper];
    persistSavedPapers(updatedPapers);
  };

  const removeSavedPaper = (paperId) => {
    persistSavedPapers(savedPapers.filter((item) => item.id !== paperId));
  };

  const clearSavedPapers = () => {
    if (!savedPapers.length) return;
    if (window.confirm("Remove all saved papers from My Research Library?")) {
      persistSavedPapers([]);
    }
  };

  const [searchInput, setSearchInput] = useState("");
  const [searchedTopic, setSearchedTopic] = useState("");

  const [papers, setPapers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedYear, setSelectedYear] = useState("All");
  const [accessFilter, setAccessFilter] = useState("All");
  const [resultSearch, setResultSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("relevance");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [analyticsYearRange, setAnalyticsYearRange] = useState("all");
  const [comparisonTopicA, setComparisonTopicA] = useState("Artificial Intelligence");
  const [comparisonTopicB, setComparisonTopicB] = useState("Machine Learning");
  const [comparisonA, setComparisonA] = useState(null);
  const [comparisonB, setComparisonB] = useState(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState("");
  const [recommendationTopic, setRecommendationTopic] = useState("Artificial Intelligence");
  const [recommendedPapers, setRecommendedPapers] = useState([]);
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState("");

  const [selectedPapers, setSelectedPapers] = useState([]);
  const [citationStyle, setCitationStyle] = useState("APA");
  const [selectedPaper, setSelectedPaper] = useState(null);

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Research Explorer", icon: Search },
    { name: "Research Analytics", icon: ChartNoAxesCombined },
    { name: "Topic Comparison", icon: Globe },
    { name: "Research Recommendations", icon: Sparkles },
    { name: "Citation Manager", icon: Quote },
    { name: "My Research Library", icon: Bookmark },
    { name: "About ARIS", icon: Info }
  ];

  // Search OpenAlex API
  const handleSearch = async (event) => {
    event.preventDefault();

    const topic = searchInput.trim();

    if (!topic) {
      setError("Please enter a research topic.");
      return;
    }

    if (loading) return;

    // Read API key from the .env file
    const apiKey = import.meta.env.VITE_OPENALEX_API_KEY?.trim();

    if (!apiKey) {
      setError(
        "OpenAlex API key is missing. Please add VITE_OPENALEX_API_KEY to your .env file and restart the development server."
      );
      return;
    }

    setLoading(true);
    setError("");
    setPapers([]);
    setTotalCount(0);
    setSelectedPapers([]);
    setSearchedTopic(topic);

    setSelectedYear("All");
    setAccessFilter("All");
    setResultSearch("");
    setSortOrder("relevance");
    setCurrentPage(1);

    try {
      const params = new URLSearchParams({
        search: topic,
        per_page: "50",
        sort: "relevance_score:desc",
        api_key: apiKey
      });

      const response = await fetch(
        `${OPENALEX_URL}?${params.toString()}`
      );

      // Read response safely
      let data = {};

      try {
        data = await response.json();
      } catch {
        throw new Error(
          "OpenAlex returned an invalid response. Please try again."
        );
      }

      // Handle rate limiting
      if (response.status === 429) {
        const retryTime =
          Number(data.retryAfter) ||
          Number(response.headers.get("Retry-After")) ||
          40;

        throw new Error(
          `OpenAlex rate limit reached. Please wait approximately ${retryTime} seconds before trying again.`
        );
      }

      // Handle API key errors
      if (response.status === 403) {
        throw new Error(
          data.message ||
          "Your OpenAlex API key may not be activated. Please check your email and activate the key."
        );
      }

      // Handle other errors
      if (!response.ok) {
        throw new Error(
          data.message ||
          data.error ||
          `OpenAlex request failed with status ${response.status}.`
        );
      }

      const formattedPapers = (data.results || []).map(formatPaper);

      setPapers(formattedPapers);
      setTotalCount(data.meta?.count || 0);

      navigateToPage("Research Explorer");

      if (formattedPapers.length === 0) {
        setError(
          "No research papers were found for this topic. Try different keywords."
        );
      }
    } catch (err) {
      setError(
        err.message ||
        "Unable to fetch research papers. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Compare two research topics using independent live OpenAlex searches.
  const handleTopicComparison = async (event) => {
    event.preventDefault();
    const topicA = comparisonTopicA.trim();
    const topicB = comparisonTopicB.trim();
    if (!topicA || !topicB) {
      setComparisonError("Please enter both research topics.");
      return;
    }
    if (topicA.toLowerCase() === topicB.toLowerCase()) {
      setComparisonError("Enter two different topics to compare.");
      return;
    }
    const apiKey = import.meta.env.VITE_OPENALEX_API_KEY?.trim();
    if (!apiKey) {
      setComparisonError("OpenAlex API key is missing. Check your .env file and restart the development server.");
      return;
    }

    setComparisonLoading(true);
    setComparisonError("");
    setComparisonA(null);
    setComparisonB(null);

    const fetchTopic = async (topic) => {
      const params = new URLSearchParams({
        search: topic,
        per_page: "50",
        sort: "relevance_score:desc",
        api_key: apiKey
      });
      const response = await fetch(`${OPENALEX_URL}?${params.toString()}`);
      let data = {};
      try { data = await response.json(); } catch {
        throw new Error("OpenAlex returned an invalid response.");
      }
      if (response.status === 429) {
        throw new Error("OpenAlex rate limit reached. Please wait a little and try again.");
      }
      if (!response.ok) {
        throw new Error(data.message || data.error || `OpenAlex request failed (${response.status}).`);
      }
      return { topic, total: Number(data.meta?.count || 0), papers: (data.results || []).map(formatPaper) };
    };

    try {
      const [resultA, resultB] = await Promise.all([fetchTopic(topicA), fetchTopic(topicB)]);
      setComparisonA(resultA);
      setComparisonB(resultB);
    } catch (err) {
      setComparisonError(err.message || "Could not compare these topics. Please try again.");
    } finally {
      setComparisonLoading(false);
    }
  };

  // Find relevant research papers for a topic using live OpenAlex results.
  const handleRecommendations = async (event) => {
    event.preventDefault();
    const topic = recommendationTopic.trim();
    if (!topic) {
      setRecommendationError("Please enter a research topic.");
      return;
    }
    const apiKey = import.meta.env.VITE_OPENALEX_API_KEY?.trim();
    if (!apiKey) {
      setRecommendationError("OpenAlex API key is missing. Check your .env file and restart the development server.");
      return;
    }
    setRecommendationLoading(true);
    setRecommendationError("");
    setRecommendedPapers([]);
    try {
      const params = new URLSearchParams({
        search: topic,
        per_page: "20",
        sort: "relevance_score:desc",
        api_key: apiKey
      });
      const response = await fetch(`${OPENALEX_URL}?${params.toString()}`);
      let data = {};
      try { data = await response.json(); } catch {
        throw new Error("OpenAlex returned an invalid response.");
      }
      if (response.status === 429) {
        throw new Error("OpenAlex rate limit reached. Please wait a little and try again.");
      }
      if (!response.ok) {
        throw new Error(data.message || data.error || `OpenAlex request failed (${response.status}).`);
      }
      setRecommendedPapers((data.results || []).map(formatPaper));
      if (!(data.results || []).length) {
        setRecommendationError("No related papers were found. Try a broader topic or different keywords.");
      }
    } catch (err) {
      setRecommendationError(err.message || "Unable to load research recommendations. Please try again.");
    } finally {
      setRecommendationLoading(false);
    }
  };

  const getComparisonMetrics = (result) => {
    const list = result?.papers || [];
    const citations = list.reduce((sum, paper) => sum + Number(paper.citations || 0), 0);
    const openAccess = list.filter((paper) => paper.openAccess).length;
    const yearCounts = {};
    list.forEach((paper) => {
      if (paper.year !== "Unknown") yearCounts[paper.year] = (yearCounts[paper.year] || 0) + 1;
    });
    return {
      fetched: list.length,
      total: result?.total || 0,
      averageCitations: list.length ? Math.round(citations / list.length) : 0,
      openAccessRate: list.length ? Math.round((openAccess / list.length) * 100) : 0,
      yearCounts
    };
  };

  const comparisonMetricsA = getComparisonMetrics(comparisonA);
  const comparisonMetricsB = getComparisonMetrics(comparisonB);
  const comparisonYears = [...new Set([
    ...Object.keys(comparisonMetricsA.yearCounts),
    ...Object.keys(comparisonMetricsB.yearCounts)
  ])].sort((a, b) => Number(a) - Number(b));
  const topicComparisonChartData = comparisonYears.map((year) => ({
    year,
    [comparisonA?.topic || "Topic A"]: comparisonMetricsA.yearCounts[year] || 0,
    [comparisonB?.topic || "Topic B"]: comparisonMetricsB.yearCounts[year] || 0
  }));

  // Publication years
  const availableYears = [
    ...new Set(
      papers
        .map((paper) => String(paper.year))
        .filter((year) => year !== "Unknown")
    )
  ].sort((a, b) => Number(b) - Number(a));

  // Apply filters
  const filteredPapers = papers.filter((paper) => {
    const yearMatches =
      selectedYear === "All" ||
      String(paper.year) === selectedYear;

    const accessMatches =
      accessFilter === "All" ||
      (accessFilter === "Open Access" && paper.openAccess) ||
      (accessFilter === "Not Open Access" && !paper.openAccess);

    const query = resultSearch.trim().toLowerCase();
    const searchMatches = !query || [
      paper.title,
      paper.journal,
      ...(paper.authors || []),
      paper.abstract
    ].some((value) => String(value || "").toLowerCase().includes(query));

    return yearMatches && accessMatches && searchMatches;
  });

  const sortedPapers = [...filteredPapers].sort((a, b) => {
    if (sortOrder === "citations") return Number(b.citations || 0) - Number(a.citations || 0);
    if (sortOrder === "newest") return Number(b.year || 0) - Number(a.year || 0);
    if (sortOrder === "oldest") return Number(a.year || 0) - Number(b.year || 0);
    if (sortOrder === "title") return String(a.title || "").localeCompare(String(b.title || ""));
    return papers.indexOf(a) - papers.indexOf(b);
  });

  const totalResultPages = Math.max(1, Math.ceil(sortedPapers.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalResultPages);
  const paginatedPapers = sortedPapers.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  );

  // Statistics
  const totalCitations = papers.reduce(
    (sum, paper) => sum + Number(paper.citations || 0),
    0
  );

  const openAccessCount = papers.filter(
    (paper) => paper.openAccess
  ).length;

  const uniqueAuthors = new Set(
    papers.flatMap((paper) => paper.authors || [])
  ).size;

  const stats = [
    {
      title: "Total Research Works",
      value: totalCount.toLocaleString(),
      description: "Matching works in OpenAlex",
      icon: FileText
    },
    {
      title: "Citations in Results",
      value: totalCitations.toLocaleString(),
      description: "Combined citations of fetched papers",
      icon: Quote
    },
    {
      title: "Open Access Works",
      value: openAccessCount.toLocaleString(),
      description: "Among fetched papers",
      icon: Globe
    },
    {
      title: "Unique Authors",
      value: uniqueAuthors.toLocaleString(),
      description: "Among fetched papers",
      icon: Users
    }
  ];

  // Analytics can be narrowed to all fetched years, the latest 5 years,
  // or the latest 10 years. The range is based on the newest year in the
  // fetched result set, not the current calendar year.
  const knownPublicationYears = papers
    .map((paper) => Number(paper.year))
    .filter((year) => Number.isFinite(year) && year > 0);
  const newestFetchedYear = knownPublicationYears.length
    ? Math.max(...knownPublicationYears)
    : 0;
  const analyticsPapers = papers.filter((paper) => {
    if (analyticsYearRange === "all" || paper.year === "Unknown") return true;
    const year = Number(paper.year);
    return year >= newestFetchedYear - Number(analyticsYearRange) + 1;
  });
  const analyticsCitations = analyticsPapers.reduce(
    (sum, paper) => sum + Number(paper.citations || 0), 0
  );
  const analyticsOpenAccess = analyticsPapers.filter((paper) => paper.openAccess).length;
  const analyticsAverageCitations = analyticsPapers.length
    ? Math.round(analyticsCitations / analyticsPapers.length)
    : 0;
  const analyticsOpenAccessRate = analyticsPapers.length
    ? Math.round((analyticsOpenAccess / analyticsPapers.length) * 100)
    : 0;
  const analyticsYearCount = new Set(
    analyticsPapers.map((paper) => paper.year).filter((year) => year !== "Unknown")
  ).size;

  const exportAnalyticsCSV = () => {
    const rows = [
      ["Title", "Authors", "Publication Year", "Journal", "Citations", "Open Access", "DOI"],
      ...analyticsPapers.map((paper) => [
        paper.title,
        (paper.authors || []).join("; "),
        paper.year,
        paper.journal,
        paper.citations,
        paper.openAccess ? "Yes" : "No",
        paper.doi
      ])
    ];
    const csv = rows.map((row) => row.map((value) => {
      const safe = String(value ?? "").replace(/"/g, '""');
      return `"${safe}"`;
    }).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aris-${(searchedTopic || "research").trim().replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-analytics.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  // Chart 1: Publication trends
  const yearCounts = {};

  analyticsPapers.forEach((paper) => {
    if (paper.year !== "Unknown") {
      yearCounts[paper.year] =
        (yearCounts[paper.year] || 0) + 1;
    }
  });

  const publicationData = Object.entries(yearCounts)
    .map(([year, count]) => ({
      year,
      publications: count
    }))
    .sort((a, b) => Number(a.year) - Number(b.year));

  // Chart 2: Citation analysis
  const citationData = [...analyticsPapers]
    .sort((a, b) => b.citations - a.citations)
    .slice(0, 8)
    .map((paper) => ({
      title:
        paper.title.length > 35
          ? paper.title.slice(0, 35) + "..."
          : paper.title,
      citations: paper.citations
    }));

  // Chart 3: Open Access distribution
  const accessData = [
    { name: "Open Access", value: analyticsOpenAccess },
    {
      name: "Not marked Open Access",
      value: analyticsPapers.length - analyticsOpenAccess
    }
  ];

  // Chart 4: Author analysis
  const authorCounts = {};

  analyticsPapers.forEach((paper) => {
    (paper.authors || []).forEach((author) => {
      authorCounts[author] =
        (authorCounts[author] || 0) + 1;
    });
  });

  const authorData = Object.entries(authorCounts)
    .map(([name, count]) => ({
      name:
        name.length > 22
          ? name.slice(0, 22) + "..."
          : name,
      papers: count
    }))
    .sort((a, b) => b.papers - a.papers)
    .slice(0, 8);

  // Chart 5: Country analysis
  const countryCounts = {};

  analyticsPapers.forEach((paper) => {
    const countries = new Set(
      (paper.institutions || [])
        .map((item) => item.country)
        .filter((country) => country !== "Unknown")
    );

    countries.forEach((country) => {
      countryCounts[country] =
        (countryCounts[country] || 0) + 1;
    });
  });

  const countryData = Object.entries(countryCounts)
    .map(([country, count]) => ({
      country,
      publications: count
    }))
    .sort((a, b) => b.publications - a.publications)
    .slice(0, 8);

  // Citation selection
  const togglePaper = (id) => {
    setSelectedPapers((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const chosenPapers = papers.filter((paper) =>
    selectedPapers.includes(paper.id)
  );

  const generatedCitations = chosenPapers.map((paper) =>
    citationStyle === "APA"
      ? makeAPA(paper)
      : makeBibTeX(paper)
  );

  // Copy citations
  const copyCitations = async () => {
    if (!generatedCitations.length) return;

    try {
      await navigator.clipboard.writeText(
        generatedCitations.join("\n\n")
      );

      alert("Citations copied successfully!");
    } catch {
      alert("Unable to copy citations. Check browser permissions.");
    }
  };

  // Download citations
  const downloadCitations = () => {
    if (!generatedCitations.length) return;

    const content = generatedCitations.join("\n\n");

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;

    link.download =
      citationStyle === "APA"
        ? "ARIS_APA_Citations.txt"
        : "ARIS_BibTeX_Citations.bib";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  // Top bar
  const renderTopbar = () => (
    <header className="topbar">
      <div className="breadcrumb">
        <span>Workspace</span>
        <span>/</span>
        <strong>{activePage}</strong>
      </div>

      <div className="topbar-right">
        <div className="status">
          <span className="status-dot"></span>
          Research platform
        </div>

        <button
          className="icon-button"
          aria-label="Notifications"
          type="button"
        >
          <Bell size={20} />
        </button>

        <div className="profile">
          <div className="profile-avatar">A</div>

          <div className="profile-details">
            <strong>ARIS User</strong>
            <span>Researcher</span>
          </div>

          <ChevronDown size={16} />
        </div>
      </div>
    </header>
  );

  // Search section
  const renderSearch = () => (
    <section className="search-section">
      <div className="section-heading">
        <div>
          <h2>Discover Research</h2>
          <p>Explore academic research works.</p>
        </div>

        <span className="live-tag">
          <span className="status-dot"></span>
          OpenAlex Powered
        </span>
      </div>

      <form className="search-box" onSubmit={handleSearch}>
        <Search size={21} />

        <input
          type="text"
          placeholder="Search topics, research papers or keywords..."
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />

        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search"}
          <ArrowUpRight size={17} />
        </button>
      </form>

      <p className="search-note">
        Search academic research using the OpenAlex API.
      </p>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}
    </section>
  );

  // Statistics cards
  const renderStats = () => (
    <section className="stats-section">
      <div className="section-heading">
        <div>
          <h2>Research Overview</h2>
          <p>Key academic research indicators.</p>
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="stat-card" key={stat.title}>
              <div className="stat-top">
                <div className="stat-icon">
                  <Icon size={21} />
                </div>

                <ArrowUpRight
                  size={18}
                  className="stat-arrow"
                />
              </div>

              <h3>{stat.value}</h3>
              <h4>{stat.title}</h4>
              <p>{stat.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );

  // Research papers
  const renderResearchPapers = () => (
    <section className="papers-section">
      <div className="section-heading">
        <div>
          <h2>Research Papers</h2>
          <p>
            {searchedTopic
              ? `Search results for "${searchedTopic}"`
              : "Discover academic publications."}
          </p>
        </div>

        <span className="coming-soon">
          {filteredPapers.length} papers displayed
        </span>
      </div>

      {loading && (
        <div className="papers-empty">
          <h3>Searching academic research...</h3>
          <p>Fetching data from OpenAlex.</p>
        </div>
      )}

      {!loading && papers.length > 0 && (
        <>
          <div className="filter-panel">
            <div className="filter-heading">
              <Filter size={18} />
              <strong>Filter Research Papers</strong>
            </div>

            <div className="filter-controls advanced-filter-controls">
              <div className="advanced-filter-search">
                <label htmlFor="aris-result-search">Search within results</label>
                <input
                  id="aris-result-search"
                  type="search"
                  placeholder="Title, author, journal or abstract..."
                  value={resultSearch}
                  onChange={(event) => { setResultSearch(event.target.value); setCurrentPage(1); }}
                />
              </div>

              <div>
                <label>Publication Year</label>

                <select
                  value={selectedYear}
                  onChange={(event) => {
                    setSelectedYear(event.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="All">All Years</option>

                  {availableYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Access Type</label>

                <select
                  value={accessFilter}
                  onChange={(event) => {
                    setAccessFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="All">All Papers</option>
                  <option value="Open Access">Open Access</option>
                  <option value="Not Open Access">
                    Not Open Access
                  </option>
                </select>
              </div>

              <div>
                <label htmlFor="aris-sort-results">Sort results</label>
                <select
                  id="aris-sort-results"
                  value={sortOrder}
                  onChange={(event) => { setSortOrder(event.target.value); setCurrentPage(1); }}
                >
                  <option value="relevance">OpenAlex relevance</option>
                  <option value="citations">Most cited</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title (A–Z)</option>
                </select>
              </div>

              <div>
                <label htmlFor="aris-page-size">Papers per page</label>
                <select
                  id="aris-page-size"
                  value={pageSize}
                  onChange={(event) => { setPageSize(Number(event.target.value)); setCurrentPage(1); }}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedYear("All");
                  setAccessFilter("All");
                  setResultSearch("");
                  setSortOrder("relevance");
                  setPageSize(10);
                  setCurrentPage(1);
                }}
              >
                Reset Filters
              </button>
            </div>
          </div>

          {filteredPapers.length > 0 ? (
            <div className="results-list">
              {paginatedPapers.map((paper) => (
                <article className="paper-card" key={paper.id}>
                  <div className="paper-main">
                    <div className="paper-type">
                      {paper.workType}
                    </div>

                    <h3>{paper.title}</h3>

                    <p className="paper-authors">
                      {paper.authors.slice(0, 5).join(", ")}
                      {paper.authors.length > 5 ? " et al." : ""}
                    </p>

                    <p className="paper-journal">
                      {paper.journal}
                    </p>

                    <div className="paper-meta">
                      <span>Year: {paper.year}</span>

                      <span>
                        Citations: {paper.citations.toLocaleString()}
                      </span>

                      <span
                        className={
                          paper.openAccess
                            ? "access-open"
                            : "access-closed"
                        }
                      >
                        {paper.openAccess
                          ? "Open Access"
                          : "Not marked Open Access"}
                      </span>
                    </div>

                    {paper.abstract && (
                      <details className="abstract-details">
                        <summary>View Abstract</summary>
                        <p>{paper.abstract}</p>
                      </details>
                    )}

                    <label className="citation-select">
                      <input
                        type="checkbox"
                        checked={selectedPapers.includes(paper.id)}
                        onChange={() => togglePaper(paper.id)}
                      />
                      Select for citation
                    </label>
                  </div>

                  <div className="paper-card-actions">
                    <button
                      type="button"
                      className="paper-details-button"
                      onClick={() => setSelectedPaper(paper)}
                      aria-label="View paper details"
                      title="View paper details"
                    >
                      <FileText size={18} />
                    </button>
                    <button
                      type="button"
                      className={`save-paper-button ${savedPapers.some((item) => item.id === paper.id) ? "is-saved" : ""}`}
                      onClick={() => toggleSavedPaper(paper)}
                      aria-label={savedPapers.some((item) => item.id === paper.id) ? "Remove saved paper" : "Save paper"}
                      title={savedPapers.some((item) => item.id === paper.id) ? "Remove from library" : "Save to library"}
                    >
                      <Bookmark size={18} fill={savedPapers.some((item) => item.id === paper.id) ? "currentColor" : "none"} />
                    </button>
                    <a
                    className="paper-link"
                    href={paper.doi || paper.id}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open research paper"
                  >
                    <ExternalLink size={18} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="papers-empty">
              <Search size={35} />
              <h3>No matching papers found</h3>
              <p>Try changing your filters.</p>
            </div>
          )}

          <div className="results-pagination">
            <p className="results-note">
              Showing {sortedPapers.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1}–{Math.min(safeCurrentPage * pageSize, sortedPapers.length)} of {sortedPapers.length} filtered papers ({papers.length} fetched from {totalCount.toLocaleString()} matching OpenAlex works).
            </p>
            <div className="pagination-actions" aria-label="Research results pages">
              <button type="button" disabled={safeCurrentPage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}>Previous</button>
              <span>Page {safeCurrentPage} of {totalResultPages}</span>
              <button type="button" disabled={safeCurrentPage >= totalResultPages} onClick={() => setCurrentPage((page) => Math.min(totalResultPages, page + 1))}>Next</button>
            </div>
          </div>
        </>
      )}

      {!loading && papers.length === 0 && !error && (
        <div className="papers-empty">
          <BookOpen size={35} />
          <h3>Your research journey starts here</h3>
          <p>
            Search a topic to discover papers, authors and citations.
          </p>
        </div>
      )}
    </section>
  );

  // Topic comparison page
  const renderTopicComparison = () => (
    <section className="topic-comparison-section">
      <div className="section-heading">
        <div>
          <h2>Research Topic Comparison</h2>
          <p>Compare publication activity and research impact across two topics.</p>
        </div>
        <span className="coming-soon">Live OpenAlex data</span>
      </div>

      <form className="topic-comparison-form" onSubmit={handleTopicComparison}>
        <div className="comparison-input-group">
          <label htmlFor="comparison-topic-a">First research topic</label>
          <input id="comparison-topic-a" value={comparisonTopicA} onChange={(event) => setComparisonTopicA(event.target.value)} placeholder="e.g. Artificial Intelligence" />
        </div>
        <div className="comparison-input-group">
          <label htmlFor="comparison-topic-b">Second research topic</label>
          <input id="comparison-topic-b" value={comparisonTopicB} onChange={(event) => setComparisonTopicB(event.target.value)} placeholder="e.g. Machine Learning" />
        </div>
        <button className="analytics-export-button comparison-submit" type="submit" disabled={comparisonLoading}>
          <Search size={16} /> {comparisonLoading ? "Comparing topics..." : "Compare Topics"}
        </button>
      </form>

      {comparisonError && <div className="comparison-error" role="alert">{comparisonError}</div>}

      {comparisonLoading && (
        <div className="papers-empty comparison-loading">
          <ChartNoAxesCombined size={34} />
          <h3>Comparing research topics</h3>
          <p>Fetching up to 50 relevant works for each topic from OpenAlex.</p>
        </div>
      )}

      {comparisonA && comparisonB && !comparisonLoading && (
        <>
          <p className="analytics-note">Comparison uses up to 50 most relevant fetched papers per topic. Matching-work totals are supplied by OpenAlex; metrics below are calculated from the fetched papers only.</p>
          <div className="comparison-results-grid">
            {[{ result: comparisonA, metrics: comparisonMetricsA, tone: "comparison-a" }, { result: comparisonB, metrics: comparisonMetricsB, tone: "comparison-b" }].map(({ result, metrics, tone }) => (
              <article className={`comparison-topic-card ${tone}`} key={result.topic}>
                <h3>{result.topic}</h3>
                <div className="comparison-primary-number">{metrics.total.toLocaleString()}</div>
                <p>Matching works in OpenAlex</p>
                <div className="comparison-metric-row"><span>Fetched papers</span><strong>{metrics.fetched}</strong></div>
                <div className="comparison-metric-row"><span>Average citations</span><strong>{metrics.averageCitations.toLocaleString()}</strong></div>
                <div className="comparison-metric-row"><span>Open access share</span><strong>{metrics.openAccessRate}%</strong></div>
              </article>
            ))}
          </div>

          {topicComparisonChartData.length > 0 ? (
            <div className="chart-card comparison-chart-card">
              <div className="chart-title">
                <div><h3>Publication Trend Comparison</h3><p>Fetched papers grouped by publication year</p></div>
                <ChartNoAxesCombined size={21} />
              </div>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={topicComparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey={comparisonA.topic} name={comparisonA.topic} stroke="#315CE8" strokeWidth={3} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey={comparisonB.topic} name={comparisonB.topic} stroke="#16A085" strokeWidth={3} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="papers-empty"><p>No publication-year information was available for these fetched results.</p></div>
          )}
        </>
      )}

      {!comparisonA && !comparisonLoading && !comparisonError && (
        <div className="papers-empty comparison-empty">
          <Globe size={38} />
          <h3>Start comparing research topics</h3>
          <p>Enter two topics and select Compare Topics to view their publication and citation metrics.</p>
        </div>
      )}
    </section>
  );

  // Research Recommendations page
  const renderRecommendations = () => (
    <section className="recommendations-section">
      <div className="section-heading">
        <div>
          <h2>Discover Related Research</h2>
          <p>Find relevant academic papers from the OpenAlex scholarly index.</p>
        </div>
        <span className="coming-soon">Live OpenAlex data</span>
      </div>

      <form className="recommendation-form" onSubmit={handleRecommendations}>
        <div className="comparison-input-group">
          <label htmlFor="recommendation-topic">Research topic or keywords</label>
          <input id="recommendation-topic" value={recommendationTopic} onChange={(event) => setRecommendationTopic(event.target.value)} placeholder="e.g. Renewable energy" />
        </div>
        <button className="analytics-export-button" type="submit" disabled={recommendationLoading}>
          <Search size={16} /> {recommendationLoading ? "Finding papers..." : "Find Related Papers"}
        </button>
      </form>

      {recommendationError && <div className="comparison-error" role="alert">{recommendationError}</div>}
      {recommendationLoading && (
        <div className="papers-empty">
          <Sparkles size={36} />
          <h3>Finding related research</h3>
          <p>Searching OpenAlex for relevant academic papers.</p>
        </div>
      )}

      {!recommendationLoading && recommendedPapers.length > 0 && (
        <>
          <p className="analytics-note">Showing up to 20 relevant works returned by OpenAlex for “{recommendationTopic.trim()}”. Results are ranked by OpenAlex relevance, not generated or personalized recommendations.</p>
          <div className="recommendation-results">
            {recommendedPapers.map((paper, index) => (
              <article className="recommendation-paper-card" key={paper.id}>
                <div className="recommendation-rank">{index + 1}</div>
                <div className="recommendation-paper-content">
                  <h3>{paper.title}</h3>
                  <p className="paper-authors">{paper.authors.slice(0, 4).join(", ") || "Author information unavailable"}</p>
                  <div className="paper-meta">
                    <span>Year: {paper.year}</span>
                    <span>Citations: {Number(paper.citations || 0).toLocaleString()}</span>
                    <span className={paper.openAccess ? "access-open" : "access-closed"}>{paper.openAccess ? "Open access" : "Access status not open"}</span>
                  </div>
                  <div className="recommendation-actions">
                    <button type="button" className="paper-details-button" onClick={() => setSelectedPaper(paper)}><FileText size={16} /> View details</button>
                    <button type="button" className={`save-paper-button ${savedPapers.some((item) => item.id === paper.id) ? "is-saved" : ""}`} onClick={() => toggleSavedPaper(paper)}><Bookmark size={16} fill={savedPapers.some((item) => item.id === paper.id) ? "currentColor" : "none"} /> {savedPapers.some((item) => item.id === paper.id) ? "Saved" : "Save paper"}</button>
                    {paper.doi && <a className="paper-link" href={paper.doi} target="_blank" rel="noreferrer"><ExternalLink size={16} /> DOI</a>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {!recommendationLoading && recommendedPapers.length === 0 && !recommendationError && (
        <div className="papers-empty">
          <Sparkles size={38} />
          <h3>Explore a research topic</h3>
          <p>Enter a topic above to discover related academic papers.</p>
        </div>
      )}
    </section>
  );

  // Research Analytics - FIVE CHARTS
  const renderAnalytics = () => (
    <section className="analytics-section">
      <div className="section-heading">
        <div>
          <h2>Research Analytics</h2>
          <p>Visual insights into academic publication patterns.</p>
        </div>

        <span className="coming-soon">
          {papers.length > 0
            ? "Live research data"
            : "Awaiting search"}
        </span>
      </div>

      {papers.length === 0 ? (
        <div className="papers-empty">
          <ChartNoAxesCombined size={40} />

          <h3>Research analytics will appear here</h3>

          <p>
            Search a research topic in Research Explorer to generate
            charts using OpenAlex data.
          </p>

          <button
            className="nav-item"
            onClick={() => navigateToPage("Research Explorer")}
          >
            <Search size={18} />
            Open Research Explorer
          </button>
        </div>
      ) : (
        <>
          <p className="analytics-note">
            Analytics for: <strong>{searchedTopic}</strong>. These insights describe
            the fetched result set, not the entire OpenAlex database.
          </p>

          <div className="analytics-toolbar">
            <div className="analytics-range-control">
              <label htmlFor="aris-analytics-range">Publication period</label>
              <select
                id="aris-analytics-range"
                value={analyticsYearRange}
                onChange={(event) => setAnalyticsYearRange(event.target.value)}
              >
                <option value="all">All fetched years</option>
                <option value="10">Latest 10 years</option>
                <option value="5">Latest 5 years</option>
              </select>
            </div>
            <button
              type="button"
              className="analytics-export-button"
              onClick={exportAnalyticsCSV}
              disabled={analyticsPapers.length === 0}
            >
              <Download size={16} /> Export analytics CSV
            </button>
          </div>

          <div className="analytics-summary-grid">
            <article className="analytics-summary-card">
              <span>Analyzed papers</span>
              <strong>{analyticsPapers.length.toLocaleString()}</strong>
              <small>In the selected period</small>
            </article>
            <article className="analytics-summary-card">
              <span>Average citations</span>
              <strong>{analyticsAverageCitations.toLocaleString()}</strong>
              <small>Per fetched paper</small>
            </article>
            <article className="analytics-summary-card">
              <span>Open access share</span>
              <strong>{analyticsOpenAccessRate}%</strong>
              <small>{analyticsOpenAccess} of {analyticsPapers.length} papers</small>
            </article>
            <article className="analytics-summary-card">
              <span>Years represented</span>
              <strong>{analyticsYearCount}</strong>
              <small>Distinct publication years</small>
            </article>
          </div>

          <div className="charts-grid">

            {/* CHART 1: Publication Trends */}
            <div className="chart-card">
              <div className="chart-title">
                <div>
                  <h3>Publication Trends</h3>
                  <p>Research works by publication year</p>
                </div>

                <ChartNoAxesCombined size={21} />
              </div>

              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={publicationData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />

                  <Line
                    type="monotone"
                    dataKey="publications"
                    name="Publications"
                    stroke="#315CE8"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* CHART 2: Citation Analysis */}
            <div className="chart-card">
              <div className="chart-title">
                <div>
                  <h3>Citation Analysis</h3>
                  <p>Most cited papers in these results</p>
                </div>

                <Quote size={21} />
              </div>

              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={citationData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />

                  <YAxis
                    type="category"
                    dataKey="title"
                    width={125}
                    tick={{ fontSize: 10 }}
                  />

                  <Tooltip />

                  <Bar
                    dataKey="citations"
                    name="Citations"
                    fill="#315CE8"
                    radius={[0, 5, 5, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* CHART 3: Open Access */}
            <div className="chart-card">
              <div className="chart-title">
                <div>
                  <h3>Open Access Distribution</h3>
                  <p>Accessibility of fetched papers</p>
                </div>

                <Globe size={21} />
              </div>

              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={accessData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    outerRadius={90}
                    label
                  >
                    {accessData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index]}
                      />
                    ))}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* CHART 4: Top Authors */}
            <div className="chart-card">
              <div className="chart-title">
                <div>
                  <h3>Top Research Authors</h3>
                  <p>Authors appearing in the results</p>
                </div>

                <Users size={21} />
              </div>

              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={authorData}>
                  <CartesianGrid strokeDasharray="3 3" />

                  <XAxis
                    dataKey="name"
                    angle={-25}
                    textAnchor="end"
                    height={75}
                    interval={0}
                    tick={{ fontSize: 9 }}
                  />

                  <YAxis allowDecimals={false} />
                  <Tooltip />

                  <Bar
                    dataKey="papers"
                    name="Papers"
                    fill="#16A085"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* CHART 5: Country Contributions */}
          <div className="chart-card country-card">
            <div className="chart-title">
              <div>
                <h3>Country Contributions</h3>
                <p>
                  Countries represented by research institutions
                </p>
              </div>

              <Globe size={21} />
            </div>

            {countryData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={countryData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="country" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />

                  <Bar
                    dataKey="publications"
                    name="Papers"
                    fill="#8B5CF6"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="chart-empty">
                Institution country information is unavailable.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );

  // Citation Manager
  const renderCitationManager = () => (
    <section className="citation-page">

      <div className="citation-heading">
        <div>
          <div className="citation-eyebrow">
            <Quote size={15} />
            REFERENCE MANAGEMENT
          </div>

          <h1>Citation Manager</h1>

          <p>
            Generate, copy and download academic references
            in professional citation formats.
          </p>
        </div>

        <div className="citation-heading-icon">
          <BookOpen size={35} />
        </div>
      </div>

      <div className="citation-workspace">

        <div className="citation-summary">

          <div className="citation-summary-card">
            <FileText size={23} />
            <h2>{papers.length}</h2>
            <p>Available Papers</p>
          </div>

          <div className="citation-summary-card">
            <Quote size={23} />
            <h2>{selectedPapers.length}</h2>
            <p>Selected Papers</p>
          </div>

        </div>

        <div className="citation-section">
          <h2>Select Research Papers</h2>

          <p>
            Choose the papers for which you need citations.
          </p>

          {papers.length === 0 ? (
            <div className="papers-empty">
              <BookOpen size={35} />

              <h3>No research papers available</h3>

              <p>
                Go to Research Explorer and search for a topic
                before generating citations.
              </p>

              <button
                className="nav-item"
                onClick={() => navigateToPage("Research Explorer")}
              >
                <Search size={17} />
                Go to Research Explorer
              </button>
            </div>
          ) : (
            <div className="citation-paper-list">
              {papers.map((paper) => (
                <label
                  className="citation-paper-item"
                  key={paper.id}
                >
                  <input
                    type="checkbox"
                    checked={selectedPapers.includes(paper.id)}
                    onChange={() => togglePaper(paper.id)}
                  />

                  <div>
                    <strong>{paper.title}</strong>

                    <p>
                      {paper.authors.slice(0, 3).join(", ")}
                      {" · "}
                      {paper.year}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="citation-section">
          <h2>Generate Citations</h2>

          <p>
            Select a citation style and generate your references.
          </p>

          <div className="citation-style-buttons">
            <button
              type="button"
              className={
                citationStyle === "APA" ? "selected" : ""
              }
              onClick={() => setCitationStyle("APA")}
            >
              APA 7th Edition
            </button>

            <button
              type="button"
              className={
                citationStyle === "BibTeX" ? "selected" : ""
              }
              onClick={() => setCitationStyle("BibTeX")}
            >
              BibTeX
            </button>
          </div>
        </div>

        <div className="citation-section">
          <h2>Citation Preview</h2>

          <p>
            {selectedPapers.length} selected references
          </p>

          <div className="citation-preview">
            <div className="citation-preview-title">
              <Quote size={20} />
              <strong>{citationStyle}</strong>
            </div>

            {generatedCitations.length > 0 ? (
              generatedCitations.map((citation, index) => (
                <div className="citation-item" key={index}>
                  {citation}
                </div>
              ))
            ) : (
              <p>
                Select research papers above to view generated citations.
              </p>
            )}
          </div>

          <div className="citation-actions">
            <button
              type="button"
              onClick={() => setSelectedPapers([])}
              disabled={selectedPapers.length === 0}
            >
              <Trash2 size={17} />
              Clear Selection
            </button>

            <button
              type="button"
              onClick={copyCitations}
              disabled={selectedPapers.length === 0}
            >
              <Copy size={17} />
              Copy All
            </button>

            <button
              type="button"
              onClick={downloadCitations}
              disabled={selectedPapers.length === 0}
            >
              <Download size={17} />
              Download
            </button>
          </div>
        </div>

        <div className="citation-info">
          <Quote size={20} />

          <div>
            <h3>About citation formats</h3>

            <p>
              APA is commonly used in academic writing.
              BibTeX is used by LaTeX-based research documents
              to manage references.
            </p>
          </div>
        </div>

      </div>
    </section>
  );

  // My Research Library
  const renderResearchLibrary = () => (
    <section className="library-page">
      <div className="library-heading">
        <div>
          <div className="citation-eyebrow">
            <Bookmark size={15} />
            PERSONAL RESEARCH COLLECTION
          </div>
          <h1>My Research Library</h1>
          <p>Keep useful academic papers together for later reading.</p>
        </div>
        <div className="library-heading-icon">
          <Bookmark size={34} />
        </div>
      </div>

      <div className="library-toolbar">
        <div>
          <h2>Saved Papers</h2>
          <p>{savedPapers.length} {savedPapers.length === 1 ? "paper" : "papers"} in your library</p>
        </div>
        <button
          type="button"
          className="library-clear-button"
          onClick={clearSavedPapers}
          disabled={savedPapers.length === 0}
        >
          <Trash2 size={16} /> Clear library
        </button>
      </div>

      {savedPapers.length > 0 ? (
        <div className="results-list">
          {savedPapers.map((paper) => (
            <article className="paper-card" key={paper.id}>
              <div className="paper-main">
                <div className="paper-type">{paper.workType || "Research Work"}</div>
                <h3>{paper.title}</h3>
                <p className="paper-authors">{(paper.authors || []).slice(0, 5).join(", ")}</p>
                <p className="paper-journal">{paper.journal || "Publication information unavailable"}</p>
                <div className="paper-meta">
                  <span>Year: {paper.year || "Unknown"}</span>
                  <span>Citations: {Number(paper.citations || 0).toLocaleString()}</span>
                  <span className={paper.openAccess ? "access-open" : "access-closed"}>
                    {paper.openAccess ? "Open Access" : "Not marked Open Access"}
                  </span>
                </div>
                {paper.abstract && (
                  <details className="abstract-details">
                    <summary>View Abstract</summary>
                    <p>{paper.abstract}</p>
                  </details>
                )}
              </div>
              <div className="paper-card-actions">
                <button
                  type="button"
                  className="paper-details-button"
                  onClick={() => setSelectedPaper(paper)}
                  aria-label="View paper details"
                  title="View paper details"
                >
                  <FileText size={18} />
                </button>
                <button
                  type="button"
                  className="save-paper-button is-saved"
                  onClick={() => removeSavedPaper(paper.id)}
                  aria-label="Remove paper from library"
                  title="Remove from library"
                >
                  <Trash2 size={18} />
                </button>
                <a
                  className="paper-link"
                  href={paper.doi || paper.id}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Open research paper"
                >
                  <ExternalLink size={18} />
                </a>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="papers-empty library-empty">
          <Bookmark size={36} />
          <h3>Your research library is empty</h3>
          <p>Open Research Explorer and select the bookmark icon on a paper to save it here.</p>
          <button
            type="button"
            className="library-primary-button"
            onClick={() => navigateToPage("Research Explorer")}
          >
            <Search size={16} /> Explore research papers
          </button>
        </div>
      )}
      <p className="library-storage-note">Saved papers are stored in this browser on this device. They are not synced between devices or user accounts.</p>
    </section>
  );

  // Detailed view for a selected research paper
  const renderPaperDetails = () => {
    if (!selectedPaper) return null;

    const paper = selectedPaper;
    const paperUrl = paper.doi || paper.id;
    const citation = makeAPA(paper);

    return (
      <section className="paper-details-page">
        <div className="paper-details-topline">
          <button
            type="button"
            className="paper-back-button"
            onClick={() => setSelectedPaper(null)}
          >
            <ArrowUpRight size={16} className="back-arrow-icon" />
            Back to {activePage === "My Research Library" ? "My Research Library" : "Research Explorer"}
          </button>
          <span className="paper-details-label">RESEARCH PAPER DETAILS</span>
        </div>

        <div className="paper-details-hero">
          <div className="paper-type">{paper.workType || "Research Work"}</div>
          <h1>{paper.title || "Untitled Research Paper"}</h1>
          <p className="paper-details-authors">
            {(paper.authors || []).join(", ") || "Author information unavailable"}
          </p>
          <div className="paper-details-actions">
            <button
              type="button"
              className={`library-primary-button ${savedPapers.some((item) => item.id === paper.id) ? "details-saved-button" : ""}`}
              onClick={() => toggleSavedPaper(paper)}
            >
              <Bookmark size={16} fill={savedPapers.some((item) => item.id === paper.id) ? "currentColor" : "none"} />
              {savedPapers.some((item) => item.id === paper.id) ? "Remove from Library" : "Save to Library"}
            </button>
            <a className="paper-details-open-link" href={paperUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Open original publication
            </a>
          </div>
        </div>

        <div className="paper-details-grid">
          <div className="paper-details-main-card">
            <div className="paper-details-section-heading">
              <h2>Abstract</h2>
            </div>
            {paper.abstract ? (
              <p className="paper-full-abstract">{paper.abstract}</p>
            ) : (
              <p className="paper-no-abstract">An abstract is not available in the OpenAlex record for this work.</p>
            )}
          </div>

          <aside className="paper-details-side-card">
            <h2>Publication information</h2>
            <dl className="paper-information-list">
              <div><dt>Publication year</dt><dd>{paper.year || "Unknown"}</dd></div>
              <div><dt>Publication / journal</dt><dd>{paper.journal || "Not available"}</dd></div>
              <div><dt>Work type</dt><dd>{paper.workType || "Research Work"}</dd></div>
              <div><dt>Citations</dt><dd>{Number(paper.citations || 0).toLocaleString()}</dd></div>
              <div><dt>Access</dt><dd>{paper.openAccess ? "Open Access" : "Not marked Open Access"}</dd></div>
              <div><dt>DOI</dt><dd>{paper.doi ? <a href={paper.doi} target="_blank" rel="noreferrer">{paper.doi.replace(/^https?:\/\/(doi\.org\/)?/, "")}</a> : "Not available"}</dd></div>
            </dl>
          </aside>
        </div>

        <div className="paper-details-main-card paper-details-citation-card">
          <div className="paper-details-section-heading">
            <h2>APA citation</h2>
            <button type="button" className="paper-copy-citation" onClick={() => navigator.clipboard.writeText(citation).then(() => alert("APA citation copied.")).catch(() => alert("Unable to copy citation. Check browser permissions."))}>
              <Copy size={15} /> Copy citation
            </button>
          </div>
          <p className="paper-citation-text">{citation}</p>
        </div>
      </section>
    );
  };

  // About ARIS
  const renderAbout = () => (
    <section className="citation-page">

      <div className="citation-heading">
        <div>
          <div className="citation-eyebrow">
            <Sparkles size={15} />
            ABOUT THE PLATFORM
          </div>

          <h1>About ARIS</h1>

          <p>Academic Research Intelligence System</p>
        </div>

        <div className="citation-heading-icon">
          <BookOpen size={35} />
        </div>
      </div>

      <div className="citation-workspace">
        <h2>Our Platform</h2>

        <p>
          ARIS is an academic research exploration and analytics
          platform powered by the OpenAlex API. It helps users
          discover research papers, explore publication patterns,
          understand citation information and generate references.
        </p>

        <h3>Key Features</h3>

        <ul>
          <li>Academic research paper search</li>
          <li>Research publication analytics</li>
          <li>Citation analysis</li>
          <li>Author and country contributions</li>
          <li>APA and BibTeX citation generation</li>
        </ul>

        <h3>Data Source</h3>

        <p>OpenAlex API</p>
      </div>

    </section>
  );

  return (
    <div className="app-container">

      {/* Mobile menu button */}
      <button
        className="mobile-menu-button"
        type="button"
        onClick={() => setMobileMenu(!mobileMenu)}
      >
        {mobileMenu ? <X /> : <Menu />}
      </button>

      {/* Sidebar */}
      <aside
        className={`sidebar ${
          mobileMenu ? "sidebar-open" : ""
        }`}
      >

        <div className="brand">
          <div className="brand-icon">
            <BookOpen size={25} />
          </div>

          <div>
            <h2>ARIS</h2>
            <p>Research Intelligence</p>
          </div>
        </div>

        <div className="sidebar-label">
          MAIN MENU
        </div>

        <nav className="navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                type="button"
                key={item.name}
                className={`nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => navigateToPage(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-footer">
            <Sparkles size={20} />

            <div>
              <h4>Explore Research</h4>
              <p>Discover academic knowledge.</p>
            </div>
          </div>
        </div>

      </aside>

      {/* Main content */}
      <main className="main-content">

        {renderTopbar()}

        <div className="dashboard-content">

          {/* SELECTED RESEARCH PAPER DETAILS */}
          {selectedPaper && renderPaperDetails()}

          {/* DASHBOARD */}
          {!selectedPaper && activePage === "Dashboard" && (
            <>

              <section className="welcome-section">
                <div>
                  <div className="welcome-tag">
                    <Sparkles size={14} />
                    ACADEMIC RESEARCH PLATFORM
                  </div>

                  <h1>
                    Welcome to <span>ARIS.</span>
                  </h1>

                  <p>
                    Discover research, explore insights and understand
                    the world of academic knowledge.
                  </p>
                </div>

                <div className="welcome-decoration">
                  <BookOpen size={75} strokeWidth={1.2} />
                </div>
              </section>

              {renderSearch()}
              {renderStats()}

              <section className="papers-section">
                <div className="section-heading">
                  <div>
                    <h2>Recent Research Results</h2>
                    <p>Your latest fetched research papers.</p>
                  </div>

                  <button
                    className="nav-item"
                    type="button"
                    onClick={() => navigateToPage("Research Explorer")}
                  >
                    View All <ArrowUpRight size={16} />
                  </button>
                </div>

                {papers.length > 0 ? (
                  <div className="results-list">
                    {papers.slice(0, 3).map((paper) => (
                      <article
                        className="paper-card"
                        key={paper.id}
                      >
                        <div className="paper-main">
                          <h3>{paper.title}</h3>

                          <p className="paper-authors">
                            {paper.authors.slice(0, 4).join(", ")}
                          </p>

                          <div className="paper-meta">
                            <span>Year: {paper.year}</span>

                            <span>
                              Citations: {paper.citations}
                            </span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="papers-empty">
                    <BookOpen size={35} />

                    <h3>No research activity yet</h3>

                    <p>
                      Search for a topic to start exploring academic
                      research.
                    </p>
                  </div>
                )}
              </section>

            </>
          )}

          {/* RESEARCH EXPLORER */}
          {!selectedPaper && activePage === "Research Explorer" && (
            <>

              <section className="welcome-section">
                <div>
                  <div className="welcome-tag">
                    <Search size={14} />
                    ACADEMIC DISCOVERY
                  </div>

                  <h1>
                    Research <span>Explorer.</span>
                  </h1>

                  <p>
                    Search, filter and explore academic publications
                    from OpenAlex.
                  </p>
                </div>

                <div className="welcome-decoration">
                  <Search size={70} strokeWidth={1.2} />
                </div>
              </section>

              {renderSearch()}
              {renderResearchPapers()}

            </>
          )}

          {/* RESEARCH ANALYTICS */}
          {!selectedPaper && activePage === "Research Analytics" && (
            <>

              <section className="welcome-section">
                <div>
                  <div className="welcome-tag">
                    <ChartNoAxesCombined size={14} />
                    RESEARCH INSIGHTS
                  </div>

                  <h1>
                    Research <span>Analytics.</span>
                  </h1>

                  <p>
                    Understand publication trends, citations,
                    authors and research contributions.
                  </p>
                </div>

                <div className="welcome-decoration">
                  <ChartNoAxesCombined
                    size={70}
                    strokeWidth={1.2}
                  />
                </div>
              </section>

              {renderStats()}
              {renderAnalytics()}

            </>
          )}

          {/* TOPIC COMPARISON */}
          {!selectedPaper && activePage === "Topic Comparison" && (
            <>
              <section className="welcome-section">
                <div>
                  <div className="welcome-tag"><Globe size={14} /> RESEARCH COMPARISON</div>
                  <h1>Topic <span>Comparison.</span></h1>
                  <p>Compare research output, citations and open-access availability.</p>
                </div>
                <div className="welcome-decoration"><Globe size={70} strokeWidth={1.2} /></div>
              </section>
              {renderTopicComparison()}
            </>
          )}

          {/* RESEARCH RECOMMENDATIONS */}
          {!selectedPaper && activePage === "Research Recommendations" && (
            <>
              <section className="welcome-section">
                <div>
                  <div className="welcome-tag"><Sparkles size={14} /> RESEARCH DISCOVERY</div>
                  <h1>Research <span>Recommendations.</span></h1>
                  <p>Discover relevant academic papers for your research topic.</p>
                </div>
                <div className="welcome-decoration"><Sparkles size={70} strokeWidth={1.2} /></div>
              </section>
              {renderRecommendations()}
            </>
          )}

          {/* CITATION MANAGER */}
          {!selectedPaper && activePage === "Citation Manager" &&
            renderCitationManager()}

          {/* MY RESEARCH LIBRARY */}
          {!selectedPaper && activePage === "My Research Library" &&
            renderResearchLibrary()}

          {/* ABOUT ARIS */}
          {!selectedPaper && activePage === "About ARIS" &&
            renderAbout()}

          <footer className="footer">
            <p>
              © 2026 ARIS – Academic Research Intelligence System
            </p>

            <p>Powered by OpenAlex</p>
          </footer>

        </div>
      </main>
    </div>
  );
}

export default App;
