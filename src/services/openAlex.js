
const BASE_URL = "https://api.openalex.org/works";

// Search academic research papers
export const searchPapers = async (topic) => {
  if (!topic || !topic.trim()) {
    return [];
  }

  const params = new URLSearchParams({
    search: topic.trim(),
    "per_page": "20",
    sort: "relevance_score:desc",
    select: [
      "id",
      "doi",
      "title",
      "publication_year",
      "authorships",
      "cited_by_count",
      "open_access",
      "primary_location",
      "abstract_inverted_index"
    ].join(",")
  });

  const response = await fetch(`${BASE_URL}?${params}`);

  if (!response.ok) {
    throw new Error("Unable to fetch research papers. Please try again.");
  }

  const data = await response.json();

  return data.results || [];
};

// Convert OpenAlex abstract format into readable text
export const decodeAbstract = (invertedIndex) => {
  if (!invertedIndex) {
    return "Abstract is not available.";
  }

  const words = [];

  Object.entries(invertedIndex).forEach(([word, positions]) => {
    positions.forEach((position) => {
      words[position] = word;
    });
  });

  return words.filter(Boolean).join(" ");
};

// Get author names
export const getAuthors = (authorships = []) => {
  return authorships
    .map((item) => item.author?.display_name)
    .filter(Boolean)
    .join(", ");
};

// Get journal or publication name
export const getJournal = (paper) => {
  return (
    paper.primary_location?.source?.display_name ||
    "Publication details unavailable"
  );
};
