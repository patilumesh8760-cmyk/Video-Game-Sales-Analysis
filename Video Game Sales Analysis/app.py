import os
import io
import csv
from flask import Flask, render_template, request, jsonify, Response, send_file
from src.database import (
    init_db,
    get_summary_stats,
    get_filter_options,
    get_games_paginated,
    get_game_by_id,
    add_game,
    update_game,
    delete_game,
    get_yearly_trend,
    get_genre_breakdown,
    get_platform_ranking,
    get_publisher_ranking,
    get_all_games_for_export
)
from src.analysis import analyzer

app = Flask(__name__, static_folder='assets', static_url_path='/assets', template_folder='templates')
app.config['JSON_SORT_KEYS'] = False

# Initialize DB on application start
with app.app_context():
    init_db()
    # Pre-train the ML model in the background/context
    try:
        analyzer.train_model()
    except Exception as e:
        print(f"Initial ML training warning: {e}")

def extract_filters(req_args):
    return {
        "platform": req_args.get('platform', 'All'),
        "genre": req_args.get('genre', 'All'),
        "publisher": req_args.get('publisher', 'All'),
        "year_start": req_args.get('year_start', None),
        "year_end": req_args.get('year_end', None),
        "search": req_args.get('search', '').strip()
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/filters', methods=['GET'])
def api_filters():
    try:
        data = get_filter_options()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/stats', methods=['GET'])
def api_stats():
    try:
        filters = extract_filters(request.args)
        stats = get_summary_stats(filters)
        return jsonify({"success": True, "data": stats})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/yearly', methods=['GET'])
def api_charts_yearly():
    try:
        filters = extract_filters(request.args)
        data = get_yearly_trend(filters)
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/genres', methods=['GET'])
def api_charts_genres():
    try:
        filters = extract_filters(request.args)
        data = get_genre_breakdown(filters)
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/platforms', methods=['GET'])
def api_charts_platforms():
    try:
        filters = extract_filters(request.args)
        limit = int(request.args.get('limit', 10))
        data = get_platform_ranking(filters, limit=limit)
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/publishers', methods=['GET'])
def api_charts_publishers():
    try:
        filters = extract_filters(request.args)
        limit = int(request.args.get('limit', 10))
        data = get_publisher_ranking(filters, limit=limit)
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/correlations', methods=['GET'])
def api_charts_correlations():
    try:
        data = analyzer.get_correlation_matrix()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/eras', methods=['GET'])
def api_charts_eras():
    try:
        data = analyzer.get_era_analysis()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/charts/genre-efficiency', methods=['GET'])
def api_charts_genre_efficiency():
    try:
        data = analyzer.get_genre_efficiency()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/games', methods=['GET'])
def api_get_games():
    try:
        filters = extract_filters(request.args)
        page = int(request.args.get('page', 1))
        per_page = int(request.args.get('per_page', 10))
        sort_by = request.args.get('sort_by', 'global_sales')
        sort_order = request.args.get('sort_order', 'DESC')

        result = get_games_paginated(filters, page=page, per_page=per_page, sort_by=sort_by, sort_order=sort_order)
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/games/<int:game_id>', methods=['GET'])
def api_get_game(game_id):
    try:
        game = get_game_by_id(game_id)
        if not game:
            return jsonify({"success": False, "error": "Game not found"}), 404
        return jsonify({"success": True, "data": game})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/games', methods=['POST'])
def api_add_game():
    try:
        payload = request.get_json(force=True)
        if not payload or not payload.get('name'):
            return jsonify({"success": False, "error": "Game name is required"}), 400

        new_id = add_game(payload)
        return jsonify({"success": True, "message": "Game added successfully", "id": new_id}), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/games/<int:game_id>', methods=['PUT'])
def api_update_game(game_id):
    try:
        payload = request.get_json(force=True)
        if not payload or not payload.get('name'):
            return jsonify({"success": False, "error": "Game name is required"}), 400

        success = update_game(game_id, payload)
        if not success:
            return jsonify({"success": False, "error": "Game not found or no changes made"}), 404
        return jsonify({"success": True, "message": "Game updated successfully"}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/games/<int:game_id>', methods=['DELETE'])
def api_delete_game(game_id):
    try:
        success = delete_game(game_id)
        if not success:
            return jsonify({"success": False, "error": "Game not found"}), 404
        return jsonify({"success": True, "message": "Game deleted successfully"}), 200
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/predict', methods=['POST'])
def api_predict():
    try:
        payload = request.get_json(force=True)
        platform = payload.get('platform', 'PS4')
        genre = payload.get('genre', 'Action')
        publisher = payload.get('publisher', 'Electronic Arts')

        def to_f(val):
            try:
                return float(val or 0.0)
            except (ValueError, TypeError):
                return 0.0

        na_sales = to_f(payload.get('na_sales', 0.0))
        eu_sales = to_f(payload.get('eu_sales', 0.0))
        jp_sales = to_f(payload.get('jp_sales', 0.0))

        result = analyzer.predict_sales(
            platform=platform,
            genre=genre,
            publisher=publisher,
            na_sales=na_sales,
            eu_sales=eu_sales,
            jp_sales=jp_sales
        )
        return jsonify({"success": True, "data": result})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/ml/metrics', methods=['GET'])
def api_ml_metrics():
    try:
        if not analyzer.is_trained:
            analyzer.train_model()
        return jsonify({"success": True, "data": analyzer.metrics})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/export', methods=['GET'])
def api_export_csv():
    try:
        filters = extract_filters(request.args)
        rows = get_all_games_for_export(filters)

        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=[
            'rank', 'name', 'platform', 'year', 'genre', 'publisher',
            'na_sales', 'eu_sales', 'jp_sales', 'other_sales', 'global_sales'
        ])
        writer.writeheader()
        writer.writerows(rows)

        csv_data = output.getvalue()
        output.close()

        return Response(
            csv_data,
            mimetype="text/csv",
            headers={"Content-Disposition": "attachment;filename=video_game_sales_export.csv"}
        )
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print("\n" + "=" * 55)
    print(" Video Game Sales Analysis Server running at:")
    print(f" -> http://127.0.0.1:{port}")
    print("=" * 55 + "\n")
    app.run(host='0.0.0.0', port=port, debug=True)
