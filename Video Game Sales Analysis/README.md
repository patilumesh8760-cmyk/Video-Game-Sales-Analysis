# 🎮 Video Game Sales Analytics & AI Predictor (GamePulse)

A full-stack, production-ready web application and analytics platform designed to analyze global video game sales trends, manage game catalogs with a SQLite database, and forecast worldwide revenue using Machine Learning (Random Forest).

---

## 🌟 Key Features

1. **📊 Executive Dashboard & KPIs**:
   - Real-time KPI scorecards: Total Games, Worldwide Gross Revenue ($M), Top Platform, Dominant Genre, and North America Market Share.
   - Interactive high-performance charts (powered by **ApexCharts**):
     - **Sales Evolution Timeline**: Area chart visualizing Global, NA, EU, and JP revenue from 1980 to modern era.
     - **Top Gaming Consoles**: Bar chart ranking top gaming platforms (PS2, PS3, PS4, X360, Wii, etc.).
     - **Genre Market Share**: Donut chart detailing revenue across Action, Sports, Shooter, RPG, etc.
     - **Geographic Breakdown**: Radial / Pie distribution of NA vs Europe vs Japan vs Rest of the World.
     - **Publisher Rankings**: Horizontal bar chart identifying top revenue-generating game publishers.

2. **🛠️ Full CRUD Game Data Explorer**:
   - Relational **SQLite** database storing over 1,500+ authentic game titles.
   - **Create**: Add new video game titles with auto-calculated global sales.
   - **Read**: Live search by game title, filter by platform and genre, with pagination (10/25/50/100 rows per page).
   - **Update**: Edit existing game attributes, release years, and regional sales numbers.
   - **Delete**: Safely delete game records with instant UI updates.
   - **Export**: One-click **Export to CSV** for filtered or complete datasets.

3. **🤖 Machine Learning Sales Predictor & Simulator**:
   - **Random Forest Regressor** trained on historical market data with **~90% accuracy ($R^2 \approx 0.90$)**.
   - Input target platform, genre, publisher, and projected early sales (NA, EU, JP) to simulate:
     - Predicted Worldwide Sales (in Millions of units).
     - Estimated Gross Revenue ($ Millions USD).
     - Commercial Success Tier (*Historic Mega-Blockbuster*, *Triple-A Blockbuster*, *Major Hit*, *Moderate*, *Niche*).

4. **📈 Advanced Market Insights & Eras**:
   - **Pearson Regional Correlation Matrix**: Statistical correlation between North America, Europe, Japan, and other markets.
   - **Historical Era Breakdown**: Analysis across 8-Bit/Arcade (1980s), 16-Bit & 3D Revolution (1990s), Golden Age (2000s), and Modern Connected Era (2010+).

5. **🎨 Modern UI & UX**:
   - Responsive Glassmorphic Dark & Light Theme toggle.
   - Toast notifications for user actions.
   - Zero external server dependencies for database (SQLite is embedded and portable).

---

## 🏗️ Architecture & Tech Stack

```
Video Game Sales Analysis/
│
├── app.py                      # Flask Backend & RESTful API routes
├── requirements.txt            # Python dependencies
├── README.md                   # Documentation & Setup guide
├── test_app.py                 # Automated unit and integration test suite
│
├── data/
│   ├── games.db                # SQLite Relational Database
│   └── video_game_sales.csv    # Source CSV dataset (1580+ records)
│
├── src/
│   ├── database.py             # Database schema, migrations & CRUD query engine
│   ├── analysis.py             # Statistical analysis & ML Random Forest pipeline
│   └── setup_data.py           # Dataset generator / scraper utility
│
├── templates/
│   └── index.html              # Frontend Dashboard template (HTML5)
│
└── assets/
    ├── style.css               # Modern CSS with dark/light mode & animations
    └── app.js                  # Frontend JavaScript (ApexCharts, Fetch API, CRUD)
```

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, Modern CSS3 (Glassmorphism, CSS Variables), Vanilla JavaScript, ApexCharts, Bootstrap Icons |
| **Backend** | Python Flask, RESTful JSON APIs |
| **Database** | SQLite3 (Embedded, Zero-configuration) |
| **Data & ML** | Pandas, NumPy, Scikit-Learn (Random Forest Regressor, Pipeline, OneHotEncoder) |

---

## 🚀 Quick Start Guide

### 1. Requirements
- Python 3.9 or higher (Python 3.10, 3.11, 3.12, 3.13, 3.14 supported).

### 2. Install Dependencies
Run the following command in terminal:
```bash
pip install -r requirements.txt
```
*(Or on Windows with `py`: `py -m pip install -r requirements.txt`)*

### 3. Run the Application
Start the Flask development server:
```bash
python app.py
```
*(Or on Windows with `py`: `py app.py`)*

### 4. Open in Browser
Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🧪 Running Automated Tests

A complete automated unit and integration test suite is included:
```bash
python test_app.py
```
*(Or `py test_app.py`)*

Tests cover:
- ✅ Dashboard HTML rendering
- ✅ Filter options API
- ✅ KPI summary statistics calculation
- ✅ All 6 analytics chart endpoints
- ✅ Table search & pagination
- ✅ Full CRUD lifecycle (Create, Read, Update, Delete)
- ✅ ML Model prediction & accuracy
- ✅ Dynamic CSV export generation

---

## 📡 RESTful API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Web Dashboard UI |
| `GET` | `/api/filters` | Distinct platforms, genres, publishers, year range |
| `GET` | `/api/stats` | KPI scorecards with active filters applied |
| `GET` | `/api/charts/yearly` | Year-over-year revenue breakdown |
| `GET` | `/api/charts/genres` | Genre revenue and release volume |
| `GET` | `/api/charts/platforms`| Platform gross sales rankings |
| `GET` | `/api/charts/publishers`| Top publishing companies by revenue |
| `GET` | `/api/charts/correlations`| Regional Pearson correlation matrix |
| `GET` | `/api/charts/eras` | Historical gaming era analysis |
| `GET` | `/api/games` | Filterable, searchable, paginated game list |
| `GET` | `/api/games/<id>` | Single game details |
| `POST`| `/api/games` | Insert new game record (JSON payload) |
| `PUT` | `/api/games/<id>` | Update existing game record (JSON payload) |
| `DELETE`| `/api/games/<id>` | Delete game record |
| `POST`| `/api/predict` | Predict worldwide sales using Random Forest |
| `GET` | `/api/ml/metrics` | Returns ML $R^2$ accuracy, MAE, sample counts |
| `GET` | `/api/export` | Download filtered games as CSV |

---

## 👨‍💻 Project Presentation Tips (College / Interview)
When demonstrating this project:
1. **Frontend**: Show the Dark/Light mode toggle, interactive ApexCharts with hover tooltips, and live filter dropdowns.
2. **Backend**: Explain the modular separation between `app.py` (API routing), `src/database.py` (data access layer), and `src/analysis.py` (machine learning & stats).
3. **Database**: Point out the SQLite database file `data/games.db` and demonstrate adding, editing, and deleting a record live from the UI.
4. **Machine Learning**: Navigate to the **AI Sales Predictor** tab, change the platform/genre, and demonstrate how the Random Forest pipeline dynamically estimates worldwide sales and revenue tiers.
