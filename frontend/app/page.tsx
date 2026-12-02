"use client";

import { useEffect, useState } from "react";

interface Article {
  id: number;
  title: string;
  link: string;
  source: string;
  category: string | null;
  summary: string | null;
  published: string | null;
  created_at?: string;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function HomePage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fetchNews = async () => {
    try {
      setError(null);
      const res = await fetch(`${API_BASE}/api/news?limit=50`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Failed to load news (HTTP ${res.status})`);
      }
      const data = await res.json();
      setArticles(Array.isArray(data.articles) ? data.articles : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not connect to backend API."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      setError(null);
      setStatusMessage(null);

      const res = await fetch(`${API_BASE}/api/refresh`, {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(`Refresh failed (HTTP ${res.status})`);
      }

      const result = await res.json();
      setStatusMessage(
        `Collected ${result.new_articles ?? 0} new articles.`
      );
      await fetchNews();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to refresh RSS feeds."
      );
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const categories = ["All", "World", "Technology"];

  const filteredArticles = articles.filter((item) => {
    const matchesCategory =
      selectedCategory === "All" ||
      (item.category || "").toLowerCase() === selectedCategory.toLowerCase();

    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.summary || "").toLowerCase().includes(q) ||
      item.source.toLowerCase().includes(q);

    return matchesCategory && matchesSearch;
  });

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              NewsMind AI
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Aggregated global &amp; technology news feed powered by FastAPI + Next.js
            </p>
          </div>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white font-medium transition cursor-pointer"
          >
            {refreshing ? "Refreshing..." : "Refresh News"}
          </button>
        </div>

        {/* Status & Error Banners */}
        {statusMessage && (
          <div className="mt-4 rounded-lg border border-emerald-700/60 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-300">
            {statusMessage}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-700/60 bg-red-950/50 px-4 py-3 text-sm text-red-300">
            {error} — Make sure the FastAPI backend is running on{" "}
            <code className="text-red-200">http://127.0.0.1:8000</code>.
          </div>
        )}

        {/* Filters */}
        <div className="mt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-white text-slate-950"
                      : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search headline, summary, or source..."
            className="w-full md:w-80 rounded-lg bg-slate-900 border border-slate-800 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Articles List */}
        <div className="mt-6">
          {loading ? (
            <p className="text-slate-400 text-sm">Loading articles...</p>
          ) : filteredArticles.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
              No articles found. Click <strong>Refresh News</strong> to fetch latest feeds.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredArticles.map((article) => (
                <article
                  key={article.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 hover:border-slate-700 transition"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-2">
                    <span className="px-2.5 py-0.5 rounded bg-slate-800 text-slate-200 font-medium">
                      {article.source}
                    </span>
                    {article.category && (
                      <span className="px-2.5 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800/50">
                        {article.category}
                      </span>
                    )}
                    {article.published && <span>{article.published}</span>}
                  </div>

                  <h2 className="text-lg font-semibold text-white leading-snug">
                    <a
                      href={article.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-blue-400 transition"
                    >
                      {article.title}
                    </a>
                  </h2>

                  {article.summary && (
                    <p className="mt-2 text-sm text-slate-300 leading-relaxed line-clamp-3">
                      {article.summary}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}