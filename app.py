import os
import webbrowser
import threading
from flask import Flask, render_template, request, jsonify
from geopy.geocoders import Nominatim
from recommendation import NewsRecommender

app = Flask(__name__, template_folder="templates", static_folder="static")
news_service = NewsRecommender(api_key=os.getenv("NEWSAPI_KEY", ""))


def get_place(lat, lon):
    geolocator = Nominatim(user_agent="news-recommendation-app")
    location = geolocator.reverse((lat, lon), language="en", timeout=10)
    if not location:
        return {"city": "", "state": "", "country": "", "country_code": ""}

    address = location.raw.get("address", {})
    city = (
        address.get("city")
        or address.get("town")
        or address.get("village")
        or address.get("hamlet")
        or address.get("municipality")
        or address.get("county")
        or address.get("suburb")
        or ""
    )
    state = address.get("state", "") or address.get("region", "") or address.get("state_district", "")
    country = address.get("country", "")
    country_code = address.get("country_code", "").lower()

    if not city and location.address:
        city = location.address.split(",")[0]

    return {
        "city": city,
        "state": state,
        "country": country,
        "country_code": country_code,
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/news", methods=["POST"])
def news():
    payload = request.get_json(silent=True) or {}
    lat = payload.get("lat")
    lon = payload.get("lon")
    category = payload.get("category", "all")
    query = payload.get("query", "")

    if lat is None or lon is None:
        return jsonify({"error": "Missing latitude or longitude."}), 400

    place = get_place(lat, lon)
    articles = news_service.fetch_location_news(place, category, query)
    return jsonify({"location": place, "articles": articles})


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    
    # Open browser automatically after a short delay
    def open_browser():
        threading.Timer(1.5, lambda: webbrowser.open(f"http://localhost:{port}")).start()
    
    open_browser()
    app.run(host="0.0.0.0", port=port, debug=True)
