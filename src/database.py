import sqlite3
import csv
import os
from typing import Dict, List, Any, Optional

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'games.db')
CSV_PATH = os.path.join(os.path.dirname(__file__), '..', 'data', 'video_game_sales.csv')

def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rank INTEGER,
            name TEXT NOT NULL,
            platform TEXT NOT NULL,
            year INTEGER,
            genre TEXT NOT NULL,
            publisher TEXT NOT NULL,
            na_sales REAL DEFAULT 0.0,
            eu_sales REAL DEFAULT 0.0,
            jp_sales REAL DEFAULT 0.0,
            other_sales REAL DEFAULT 0.0,
            global_sales REAL DEFAULT 0.0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()

    # Check if table has data
    cursor.execute('SELECT COUNT(*) FROM games')
    count = cursor.fetchone()[0]

    if count == 0 and os.path.exists(CSV_PATH):
        print(f"Populating database from CSV: {CSV_PATH}")
        with open(CSV_PATH, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            games_to_insert = []
            for row in reader:
                try:
                    rank = int(row.get('Rank', 0) or 0)
                except ValueError:
                    rank = 0

                name = (row.get('Name') or 'Unknown').strip()
                platform = (row.get('Platform') or 'Unknown').strip()
                
                try:
                    year_val = row.get('Year', '')
                    year = int(float(year_val)) if year_val and year_val.strip() != 'N/A' else None
                except ValueError:
                    year = None

                genre = (row.get('Genre') or 'Misc').strip()
                publisher = (row.get('Publisher') or 'Unknown').strip()

                def parse_float(val):
                    try:
                        return round(float(val), 2) if val else 0.0
                    except ValueError:
                        return 0.0

                na_s = parse_float(row.get('NA_Sales'))
                eu_s = parse_float(row.get('EU_Sales'))
                jp_s = parse_float(row.get('JP_Sales'))
                ot_s = parse_float(row.get('Other_Sales'))
                gl_s = parse_float(row.get('Global_Sales'))
                if gl_s == 0.0 and (na_s or eu_s or jp_s or ot_s):
                    gl_s = round(na_s + eu_s + jp_s + ot_s, 2)

                games_to_insert.append((
                    rank, name, platform, year, genre, publisher,
                    na_s, eu_s, jp_s, ot_s, gl_s
                ))

            cursor.executemany('''
                INSERT INTO games (
                    rank, name, platform, year, genre, publisher,
                    na_sales, eu_sales, jp_sales, other_sales, global_sales
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', games_to_insert)
            conn.commit()
            print(f"Inserted {len(games_to_insert)} records into SQLite database.")

    conn.close()

def build_filter_clause(filters: Dict[str, Any]) -> tuple:
    clauses = []
    params = []

    if filters.get('platform') and filters['platform'] != 'All':
        clauses.append("platform = ?")
        params.append(filters['platform'])

    if filters.get('genre') and filters['genre'] != 'All':
        clauses.append("genre = ?")
        params.append(filters['genre'])

    if filters.get('publisher') and filters['publisher'] != 'All':
        clauses.append("publisher = ?")
        params.append(filters['publisher'])

    if filters.get('year_start'):
        try:
            clauses.append("year >= ?")
            params.append(int(filters['year_start']))
        except ValueError:
            pass

    if filters.get('year_end'):
        try:
            clauses.append("year <= ?")
            params.append(int(filters['year_end']))
        except ValueError:
            pass

    if filters.get('search'):
        clauses.append("name LIKE ?")
        params.append(f"%{filters['search'].strip()}%")

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return where_sql, params

def get_filter_options() -> Dict[str, List[Any]]:
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT DISTINCT platform FROM games WHERE platform IS NOT NULL AND platform != '' ORDER BY platform")
    platforms = [r['platform'] for r in cursor.fetchall()]

    cursor.execute("SELECT DISTINCT genre FROM games WHERE genre IS NOT NULL AND genre != '' ORDER BY genre")
    genres = [r['genre'] for r in cursor.fetchall()]

    cursor.execute("SELECT publisher, COUNT(*) as cnt FROM games WHERE publisher IS NOT NULL AND publisher != '' GROUP BY publisher ORDER BY cnt DESC LIMIT 50")
    publishers = [r['publisher'] for r in cursor.fetchall()]

    cursor.execute("SELECT MIN(year) as min_y, MAX(year) as max_y FROM games WHERE year IS NOT NULL")
    row = cursor.fetchone()
    min_year = row['min_y'] or 1980
    max_year = row['max_y'] or 2020

    conn.close()
    return {
        "platforms": platforms,
        "genres": genres,
        "publishers": publishers,
        "min_year": min_year,
        "max_year": max_year
    }

def get_summary_stats(filters: Dict[str, Any]) -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    cursor.execute(f'''
        SELECT 
            COUNT(*) as total_games,
            COALESCE(SUM(global_sales), 0) as total_global_sales,
            COALESCE(SUM(na_sales), 0) as total_na_sales,
            COALESCE(SUM(eu_sales), 0) as total_eu_sales,
            COALESCE(SUM(jp_sales), 0) as total_jp_sales,
            COALESCE(SUM(other_sales), 0) as total_other_sales,
            COALESCE(AVG(global_sales), 0) as avg_global_sales,
            COALESCE(MAX(global_sales), 0) as max_single_game_sales
        FROM games {where_sql}
    ''', params)
    stat_row = dict(cursor.fetchone())

    # Top platform
    cursor.execute(f'''
        SELECT platform, SUM(global_sales) as total_sales
        FROM games {where_sql}
        GROUP BY platform ORDER BY total_sales DESC LIMIT 1
    ''', params)
    top_plat_row = cursor.fetchone()
    top_platform = top_plat_row['platform'] if top_plat_row else "N/A"

    # Top genre
    cursor.execute(f'''
        SELECT genre, SUM(global_sales) as total_sales
        FROM games {where_sql}
        GROUP BY genre ORDER BY total_sales DESC LIMIT 1
    ''', params)
    top_genre_row = cursor.fetchone()
    top_genre = top_genre_row['genre'] if top_genre_row else "N/A"

    # Top publisher
    cursor.execute(f'''
        SELECT publisher, SUM(global_sales) as total_sales
        FROM games {where_sql}
        GROUP BY publisher ORDER BY total_sales DESC LIMIT 1
    ''', params)
    top_pub_row = cursor.fetchone()
    top_publisher = top_pub_row['publisher'] if top_pub_row else "N/A"

    conn.close()

    total_glob = round(stat_row['total_global_sales'], 2)
    na_sum = round(stat_row['total_na_sales'], 2)
    na_pct = round((na_sum / total_glob * 100), 1) if total_glob > 0 else 0.0

    return {
        "total_games": stat_row['total_games'],
        "total_global_sales": total_glob,
        "total_na_sales": na_sum,
        "total_eu_sales": round(stat_row['total_eu_sales'], 2),
        "total_jp_sales": round(stat_row['total_jp_sales'], 2),
        "total_other_sales": round(stat_row['total_other_sales'], 2),
        "avg_global_sales": round(stat_row['avg_global_sales'], 2),
        "max_single_game_sales": round(stat_row['max_single_game_sales'], 2),
        "top_platform": top_platform,
        "top_genre": top_genre,
        "top_publisher": top_publisher,
        "na_percentage": na_pct
    }

def get_games_paginated(filters: Dict[str, Any], page: int = 1, per_page: int = 10, sort_by: str = 'global_sales', sort_order: str = 'DESC') -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    # Valid sort columns
    valid_cols = {'rank', 'name', 'platform', 'year', 'genre', 'publisher', 'na_sales', 'eu_sales', 'jp_sales', 'other_sales', 'global_sales'}
    if sort_by.lower() not in valid_cols:
        sort_by = 'global_sales'
    order = 'ASC' if sort_order.upper() == 'ASC' else 'DESC'

    cursor.execute(f"SELECT COUNT(*) FROM games {where_sql}", params)
    total_records = cursor.fetchone()[0]

    offset = (page - 1) * per_page
    query = f'''
        SELECT * FROM games 
        {where_sql}
        ORDER BY {sort_by} {order}
        LIMIT ? OFFSET ?
    '''
    cursor.execute(query, params + [per_page, offset])
    rows = [dict(r) for r in cursor.fetchall()]

    conn.close()
    return {
        "games": rows,
        "total": total_records,
        "page": page,
        "per_page": per_page,
        "total_pages": (total_records + per_page - 1) // per_page if per_page > 0 else 1
    }

def get_game_by_id(game_id: int) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM games WHERE id = ?", (game_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def add_game(data: Dict[str, Any]) -> int:
    conn = get_connection()
    cursor = conn.cursor()

    name = data.get('name', '').strip()
    platform = data.get('platform', '').strip()
    genre = data.get('genre', '').strip()
    publisher = data.get('publisher', '').strip()
    year = int(data['year']) if data.get('year') else None

    na = round(float(data.get('na_sales', 0.0) or 0.0), 2)
    eu = round(float(data.get('eu_sales', 0.0) or 0.0), 2)
    jp = round(float(data.get('jp_sales', 0.0) or 0.0), 2)
    ot = round(float(data.get('other_sales', 0.0) or 0.0), 2)
    glob = round(float(data.get('global_sales', 0.0) or (na + eu + jp + ot)), 2)
    if glob == 0.0 and (na or eu or jp or ot):
        glob = round(na + eu + jp + ot, 2)

    # Compute appropriate rank
    cursor.execute("SELECT COUNT(*) + 1 FROM games WHERE global_sales > ?", (glob,))
    rank = cursor.fetchone()[0]

    cursor.execute('''
        INSERT INTO games (rank, name, platform, year, genre, publisher, na_sales, eu_sales, jp_sales, other_sales, global_sales)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (rank, name, platform, year, genre, publisher, na, eu, jp, ot, glob))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return new_id

def update_game(game_id: int, data: Dict[str, Any]) -> bool:
    conn = get_connection()
    cursor = conn.cursor()

    name = data.get('name', '').strip()
    platform = data.get('platform', '').strip()
    genre = data.get('genre', '').strip()
    publisher = data.get('publisher', '').strip()
    year = int(data['year']) if data.get('year') else None

    na = round(float(data.get('na_sales', 0.0) or 0.0), 2)
    eu = round(float(data.get('eu_sales', 0.0) or 0.0), 2)
    jp = round(float(data.get('jp_sales', 0.0) or 0.0), 2)
    ot = round(float(data.get('other_sales', 0.0) or 0.0), 2)
    glob = round(float(data.get('global_sales', 0.0) or (na + eu + jp + ot)), 2)

    cursor.execute('''
        UPDATE games
        SET name = ?, platform = ?, year = ?, genre = ?, publisher = ?,
            na_sales = ?, eu_sales = ?, jp_sales = ?, other_sales = ?, global_sales = ?
        WHERE id = ?
    ''', (name, platform, year, genre, publisher, na, eu, jp, ot, glob, game_id))
    rows_affected = cursor.rowcount
    conn.commit()
    conn.close()
    return rows_affected > 0

def delete_game(game_id: int) -> bool:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM games WHERE id = ?", (game_id,))
    rows_affected = cursor.rowcount
    conn.commit()
    conn.close()
    return rows_affected > 0

def get_yearly_trend(filters: Dict[str, Any]) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    and_or_where = f"{where_sql} AND" if where_sql else "WHERE"
    cursor.execute(f'''
        SELECT 
            year,
            ROUND(SUM(na_sales), 2) as na_sales,
            ROUND(SUM(eu_sales), 2) as eu_sales,
            ROUND(SUM(jp_sales), 2) as jp_sales,
            ROUND(SUM(other_sales), 2) as other_sales,
            ROUND(SUM(global_sales), 2) as global_sales,
            COUNT(*) as total_releases
        FROM games
        {and_or_where} year IS NOT NULL AND year >= 1980
        GROUP BY year
        ORDER BY year ASC
    ''', params)
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def get_genre_breakdown(filters: Dict[str, Any]) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    cursor.execute(f'''
        SELECT 
            genre,
            ROUND(SUM(global_sales), 2) as total_sales,
            ROUND(SUM(na_sales), 2) as na_sales,
            ROUND(SUM(eu_sales), 2) as eu_sales,
            ROUND(SUM(jp_sales), 2) as jp_sales,
            ROUND(SUM(other_sales), 2) as other_sales,
            COUNT(*) as game_count
        FROM games
        {where_sql}
        GROUP BY genre
        ORDER BY total_sales DESC
    ''', params)
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def get_platform_ranking(filters: Dict[str, Any], limit: int = 10) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    cursor.execute(f'''
        SELECT 
            platform,
            ROUND(SUM(global_sales), 2) as total_sales,
            COUNT(*) as total_games
        FROM games
        {where_sql}
        GROUP BY platform
        ORDER BY total_sales DESC
        LIMIT ?
    ''', params + [limit])
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def get_publisher_ranking(filters: Dict[str, Any], limit: int = 10) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    cursor.execute(f'''
        SELECT 
            publisher,
            ROUND(SUM(global_sales), 2) as total_sales,
            COUNT(*) as total_games
        FROM games
        {where_sql}
        GROUP BY publisher
        ORDER BY total_sales DESC
        LIMIT ?
    ''', params + [limit])
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows

def get_all_games_for_export(filters: Dict[str, Any]) -> List[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()
    where_sql, params = build_filter_clause(filters)

    cursor.execute(f'''
        SELECT rank, name, platform, year, genre, publisher, na_sales, eu_sales, jp_sales, other_sales, global_sales
        FROM games
        {where_sql}
        ORDER BY global_sales DESC
    ''', params)
    rows = [dict(r) for r in cursor.fetchall()]
    conn.close()
    return rows
