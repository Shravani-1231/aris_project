
import { useState } from "react";
import {
  Quote,
  Copy,
  Download,
  Trash2,
  FileText,
  CheckCircle,
  Search,
  BookOpen
} from "lucide-react";

function getAuthors(authors = []) {
  if (!authors.length) return "Unknown Author";

  const formatted = authors.map((author) => {
    const parts = author.trim().split(/\s+/);
    const surname = parts.pop();
    const initials = parts
      .map((part) => `${part[0].toUpperCase()}.`)
      .join(" ");

    return `${surname}, ${initials}`;
  });

  if (formatted.length === 1) return formatted[0];

  if (formatted.length === 2) {
    return `${formatted[0]}, & ${formatted[1]}`;
  }

  if (formatted.length <= 20) {
    return (
      formatted.slice(0, -1).join(", ") +
      ", & " +
      formatted[formatted.length - 1]
    );
  }

  return formatted.slice(0, 19).join(", ") +
    ", ... " +
    formatted[formatted.length - 1];
}

function makeAPA(paper) {
  const authors = getAuthors(paper.authors);
  const year = paper.year || "n.d.";
  const title = paper.title || "Untitled research paper";
  const journal = paper.journal || "";

  let citation = `${authors} (${year}). ${title}.`;

  if (journal && journal !== "Publication not available") {
    citation += ` ${journal}.`;
  }

  if (paper.doi) {
    citation += ` ${paper.doi}`;
  }

  return citation;
}

function makeBibTeX(paper) {
  const firstAuthor = paper.authors?.[0] || "UnknownAuthor";
  const surname = firstAuthor.trim().split(/\s+/).pop();

  const year = paper.year || "unknown";
  const key = `${surname}${year}${paper.id?.split("/").pop() || "paper"}`
    .replace(/[^a-zA-Z0-9]/g, "");

  const authors = paper.authors?.join(" and ") || "Unknown Author";

  const title = paper.title || "Untitled research paper";
  const journal = paper.journal || "";
  const doi = paper.doi || "";

  return `@article{${key},
  author = {${authors}},
  title = {${title}},
  year = {${year}},
  journal = {${journal}},
  doi = {${doi}}
}`;
}

export default function CitationManager({ papers = [] }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [format, setFormat] = useState("APA");
  const [searchText, setSearchText] = useState("");
  const [message, setMessage] = useState("");

  const filteredPapers = papers.filter((paper) =>
    paper.title.toLowerCase().includes(searchText.toLowerCase())
  );

  const selectedPapers = papers.filter((paper) =>
    selectedIds.includes(paper.id)
  );

  const togglePaper = (id) => {
    setSelectedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );

    setMessage("");
  };

  const selectAll = () => {
    const visibleIds = filteredPapers.map((paper) => paper.id);

    const allVisibleSelected = visibleIds.every((id) =>
      selectedIds.includes(id)
    );

    if (allVisibleSelected) {
      setSelectedIds((previous) =>
        previous.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedIds((previous) =>
        [...new Set([...previous, ...visibleIds])]
      );
    }

    setMessage("");
  };

  const getCitation = (paper) => {
    return format === "APA"
      ? makeAPA(paper)
      : makeBibTeX(paper);
  };

  const copyCitation = async (paper) => {
    try {
      await navigator.clipboard.writeText(getCitation(paper));
      setMessage("Citation copied successfully.");
    } catch {
      setMessage("Unable to copy. Please check browser permissions.");
    }
  };

  const copyAll = async () => {
    if (!selectedPapers.length) {
      setMessage("Please select at least one research paper.");
      return;
    }

    const allCitations = selectedPapers
      .map((paper) => getCitation(paper))
      .join("\n\n");

    try {
      await navigator.clipboard.writeText(allCitations);
      setMessage("All selected citations copied successfully.");
    } catch {
      setMessage("Unable to copy citations.");
    }
  };

  const downloadCitations = () => {
    if (!selectedPapers.length) {
      setMessage("Please select at least one research paper.");
      return;
    }

    const content = selectedPapers
      .map((paper) => getCitation(paper))
      .join(format === "APA" ? "\n\n" : "\n\n");

    const extension = format === "APA" ? "txt" : "bib";

    const blob = new Blob([content], {
      type: format === "APA"
        ? "text/plain;charset=utf-8"
        : "application/x-bibtex;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `ARIS_Citations.${extension}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    setMessage("Citation file downloaded successfully.");
  };

  const removeSelected = () => {
    setSelectedIds([]);
    setMessage("Selection cleared.");
  };

  return (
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

      <div className="citation-stats">
        <div className="citation-stat-card">
          <FileText size={22} />
          <div>
            <strong>{papers.length}</strong>
            <span>Available Papers</span>
          </div>
        </div>

        <div className="citation-stat-card">
          <CheckCircle size={22} />
          <div>
            <strong>{selectedIds.length}</strong>
            <span>Selected Papers</span>
          </div>
        </div>
      </div>

      <div className="citation-workspace">

        <div className="citation-toolbar">
          <div>
            <h2>Select Research Papers</h2>
            <p>Choose the papers for which you need citations.</p>
          </div>

          <div className="citation-search">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search paper titles..."
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
        </div>

        {papers.length === 0 ? (
          <div className="citation-empty">
            <BookOpen size={40} />
            <h3>No research papers available</h3>
            <p>
              Go to Research Explorer and search for a topic
              before generating citations.
            </p>
          </div>
        ) : (
          <>
            <div className="citation-select-all">
              <label>
                <input
                  type="checkbox"
                  checked={
                    filteredPapers.length > 0 &&
                    filteredPapers.every((paper) =>
                      selectedIds.includes(paper.id)
                    )
                  }
                  onChange={selectAll}
                />
                Select all visible papers
              </label>

              <span>{filteredPapers.length} results</span>
            </div>

            <div className="citation-paper-list">
              {filteredPapers.map((paper) => (
                <label
                  className={`citation-paper ${
                    selectedIds.includes(paper.id) ? "selected" : ""
                  }`}
                  key={paper.id}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(paper.id)}
                    onChange={() => togglePaper(paper.id)}
                  />

                  <div className="citation-paper-info">
                    <h3>{paper.title}</h3>

                    <p>
                      {paper.authors?.slice(0, 4).join(", ") ||
                        "Author information unavailable"}
                    </p>

                    <div className="citation-paper-meta">
                      <span>{paper.year}</span>
                      <span>{paper.journal}</span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="citation-generator">

        <div className="citation-generator-heading">
          <div>
            <h2>Generate Citations</h2>
            <p>
              Select a citation style and generate your references.
            </p>
          </div>

          <div className="citation-format-icon">
            <Quote size={25} />
          </div>
        </div>

        <div className="citation-format-selector">
          <button
            className={format === "APA" ? "format-active" : ""}
            onClick={() => setFormat("APA")}
          >
            APA 7th Edition
          </button>

          <button
            className={format === "BibTeX" ? "format-active" : ""}
            onClick={() => setFormat("BibTeX")}
          >
            BibTeX
          </button>
        </div>

        <div className="citation-preview-heading">
          <div>
            <h3>Citation Preview</h3>
            <p>
              {selectedPapers.length} selected references
            </p>
          </div>

          <span className="citation-format-badge">{format}</span>
        </div>

        {selectedPapers.length === 0 ? (
          <div className="citation-preview-empty">
            <Quote size={30} />
            <p>
              Select research papers above to view generated citations.
            </p>
          </div>
        ) : (
          <div className="citation-preview-list">
            {selectedPapers.map((paper, index) => (
              <div className="citation-preview-item" key={paper.id}>
                <div className="citation-preview-number">
                  {index + 1}
                </div>

                <pre>{getCitation(paper)}</pre>

                <button
                  className="citation-copy-button"
                  onClick={() => copyCitation(paper)}
                  title="Copy citation"
                >
                  <Copy size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="citation-actions">
          <button
            className="citation-clear-button"
            onClick={removeSelected}
          >
            <Trash2 size={17} />
            Clear Selection
          </button>

          <button
            className="citation-copy-all"
            onClick={copyAll}
            disabled={!selectedPapers.length}
          >
            <Copy size={17} />
            Copy All
          </button>

          <button
            className="citation-download"
            onClick={downloadCitations}
            disabled={!selectedPapers.length}
          >
            <Download size={17} />
            Download {format === "APA" ? ".TXT" : ".BIB"}
          </button>
        </div>

        {message && (
          <div className="citation-message">
            <CheckCircle size={17} />
            {message}
          </div>
        )}

      </div>

      <div className="citation-information">
        <Quote size={20} />
        <div>
          <strong>About citation formats</strong>
          <p>
            APA is commonly used in academic writing.
            BibTeX is used by LaTeX-based research documents
            to manage references.
          </p>
        </div>
      </div>

    </section>
  );
}
