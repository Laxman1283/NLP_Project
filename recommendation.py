import os
import requests
import feedparser
from urllib.parse import quote
from datetime import datetime, timedelta
from geopy.geocoders import Nominatim
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import pandas as pd


class NewsRecommender:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.top_headlines_url = "https://newsapi.org/v2/top-headlines"
        self.everything_url = "https://newsapi.org/v2/everything"

    def _clean_text(self, text: str) -> str:
        return (text or "").strip()

    def _format_article(self, item: dict) -> dict:
        return {
            "title": item.get("title", "Untitled"),
            "description": self._clean_text(item.get("description", "No description available.")),
            "source": item.get("source", {}).get("name", "Unknown source"),
            "url": item.get("url", "#"),
            "publishedAt": item.get("publishedAt", ""),
        }

    def _fetch_newsapi(self, params: dict) -> list:
        if not self.api_key:
            return []
        params["apiKey"] = self.api_key
        response = requests.get(self.top_headlines_url, params=params, timeout=12)
        if response.status_code != 200:
            return []
        data = response.json()
        if data.get("status") != "ok":
            return []
        return [self._format_article(x) for x in data.get("articles", [])]

    def _fetch_everything(self, params: dict) -> list:
        if not self.api_key:
            return []
        params["apiKey"] = self.api_key
        params["pageSize"] = 30
        response = requests.get(self.everything_url, params=params, timeout=12)
        if response.status_code != 200:
            return []
        data = response.json()
        if data.get("status") != "ok":
            return []
        return [self._format_article(x) for x in data.get("articles", [])]

    def _guess_location_from_query(self, query: str) -> bool:
        if not query:
            return False

        normalized = query.strip().lower()
        if len(normalized.split()) > 3:
            return False

        blocked_keywords = ["news", "politics", "sports", "technology", "business", "entertainment", "headlines", "latest", "breaking", "updates", "today", "search"]
        if any(keyword in normalized for keyword in blocked_keywords):
            return False

        try:
            geolocator = Nominatim(user_agent="news-recommendation-query")
            place = geolocator.geocode(query, language="en", timeout=10)
            if place and place.raw and place.raw.get("type") not in ["house", "building", "address"]:
                return True
        except Exception:
            return False

        return False

    def _fetch_google_news(self, query: str) -> list:
        if not query:
            return []

        encoded_query = quote(query)
        url = f"https://news.google.com/rss/search?q={encoded_query}&hl=en-US&gl=US&ceid=US:en"
        feed = feedparser.parse(url)
        rows = []
        cutoff = datetime.utcnow() - timedelta(days=7)

        for entry in feed.entries:
            published = ""
            if entry.get("published_parsed"):
                published = datetime(*entry.published_parsed[:6]).isoformat()

            rows.append({
                "title": entry.get("title", "Untitled"),
                "description": self._clean_text(entry.get("summary", "No description available.")),
                "source": entry.get("source", "Google News"),
                "url": entry.get("link", "#"),
                "publishedAt": published,
            })

        return rows

    def fetch_location_news(self, place: dict, category: str, query: str) -> list:
        location_terms = [place.get("city", ""), place.get("state", ""), place.get("country", "")]
        location_terms = [term for term in location_terms if term]
        search_query = " ".join(location_terms)
        query = (query or "").strip()
        location_override = self._guess_location_from_query(query)

        if query:
            if location_override:
                search_query = query
                if category and category.lower() != "all" and category.lower() not in search_query.lower():
                    search_query = f"{query} {category}".strip()
            else:
                search_query = f"{search_query} {query}".strip()

        top_params = {"pageSize": 25, "q": search_query}
        if category and category.lower() != "all":
            top_params["category"] = category.lower()
        if place.get("country_code") and not location_override:
            top_params["country"] = place["country_code"]

        articles = []
        if self.api_key:
            articles = self._fetch_newsapi(top_params)

        fallback_query = search_query
        if category and category.lower() != "all" and category.lower() not in fallback_query.lower():
            fallback_query = f"{fallback_query} {category}".strip()

        if not articles:
            articles = self._fetch_everything({"q": fallback_query or place.get("country", "news"), "sortBy": "publishedAt"})

        if not articles:
            articles = self._fetch_google_news(fallback_query or place.get("country", "news"))

        return self.recommend_articles(articles, search_query, category)

    def recommend_articles(self, articles: list, search_query: str, category: str) -> list:
        df = pd.DataFrame(articles)
        if df.empty:
            return []

        df["content"] = df["title"].fillna("") + " " + df["description"].fillna("")
        search_query = search_query or category or "news"

        vectorizer = TfidfVectorizer(stop_words="english")
        tfidf_matrix = vectorizer.fit_transform(df["content"])
        query_vector = vectorizer.transform([search_query])
        cosine_scores = cosine_similarity(query_vector, tfidf_matrix).flatten()

        df["score"] = cosine_scores
        df["keyword_boost"] = df["content"].apply(
            lambda text: sum(int(term.lower() in text.lower()) for term in [search_query, category])
        )
        df = df.sort_values(by=["keyword_boost", "score"], ascending=False)
        top_articles = df.head(20).to_dict(orient="records")
        return [{
            "title": a["title"],
            "description": a["description"],
            "source": a["source"],
            "url": a["url"],
            "publishedAt": a["publishedAt"],
        } for a in top_articles]
