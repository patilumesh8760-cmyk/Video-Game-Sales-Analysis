import unittest
import json
from app import app
from src.database import get_connection

class TestVideoGameSalesProject(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.client.testing = True

    def test_01_index_page(self):
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertIn(b'GamePulse', response.data)
        self.assertIn(b'Executive Dashboard', response.data)
        print("PASS: Index Page renders successfully.")

    def test_02_api_filters(self):
        response = self.client.get('/api/filters')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertTrue(len(data['data']['platforms']) > 0)
        self.assertTrue(len(data['data']['genres']) > 0)
        print(f"PASS: Filter options loaded ({len(data['data']['platforms'])} platforms, {len(data['data']['genres'])} genres).")

    def test_03_api_stats(self):
        response = self.client.get('/api/stats')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertGreater(data['data']['total_games'], 1000)
        self.assertGreater(data['data']['total_global_sales'], 100)
        print(f"PASS: API Stats returned {data['data']['total_games']} games and ${data['data']['total_global_sales']}M global sales.")

    def test_04_api_charts(self):
        endpoints = [
            '/api/charts/yearly',
            '/api/charts/genres',
            '/api/charts/platforms?limit=10',
            '/api/charts/publishers?limit=8',
            '/api/charts/correlations',
            '/api/charts/eras'
        ]
        for ep in endpoints:
            res = self.client.get(ep)
            self.assertEqual(res.status_code, 200)
            data = json.loads(res.data)
            self.assertTrue(data['success'])
        print("PASS: All 6 analytics chart endpoints returned valid data.")

    def test_05_api_games_pagination(self):
        response = self.client.get('/api/games?page=1&per_page=10')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        self.assertEqual(len(data['data']['games']), 10)
        self.assertGreater(data['data']['total'], 1000)
        print("PASS: Games table pagination working.")

    def test_06_crud_lifecycle(self):
        # 1. CREATE
        new_game = {
            "name": "Cyber Samurai 2088",
            "platform": "PS4",
            "genre": "Action",
            "publisher": "Sony Computer Entertainment",
            "year": 2024,
            "na_sales": 3.50,
            "eu_sales": 2.80,
            "jp_sales": 1.10,
            "other_sales": 0.60,
            "global_sales": 8.00
        }
        create_res = self.client.post('/api/games', data=json.dumps(new_game), content_type='application/json')
        self.assertEqual(create_res.status_code, 201)
        created_id = json.loads(create_res.data)['id']
        print(f"PASS: Created new game record with ID: {created_id}")

        # 2. READ
        get_res = self.client.get(f'/api/games/{created_id}')
        self.assertEqual(get_res.status_code, 200)
        game_data = json.loads(get_res.data)['data']
        self.assertEqual(game_data['name'], "Cyber Samurai 2088")
        print("PASS: Successfully retrieved created game.")

        # 3. UPDATE
        update_payload = {
            "name": "Cyber Samurai 2088: Definitive Edition",
            "platform": "PS4",
            "genre": "Action",
            "publisher": "Sony Computer Entertainment",
            "year": 2024,
            "na_sales": 4.00,
            "eu_sales": 3.00,
            "jp_sales": 1.20,
            "other_sales": 0.80,
            "global_sales": 9.00
        }
        update_res = self.client.put(f'/api/games/{created_id}', data=json.dumps(update_payload), content_type='application/json')
        self.assertEqual(update_res.status_code, 200)
        print("PASS: Successfully updated game record.")

        # Verify update in DB
        verify_res = self.client.get(f'/api/games/{created_id}')
        self.assertEqual(json.loads(verify_res.data)['data']['name'], "Cyber Samurai 2088: Definitive Edition")

        # 4. DELETE
        del_res = self.client.delete(f'/api/games/{created_id}')
        self.assertEqual(del_res.status_code, 200)
        print("PASS: Successfully deleted game record.")

        # Verify deletion
        not_found_res = self.client.get(f'/api/games/{created_id}')
        self.assertEqual(not_found_res.status_code, 404)
        print("PASS: Verified deletion of record.")

    def test_07_ml_prediction(self):
        pred_payload = {
            "platform": "PS4",
            "genre": "Action",
            "publisher": "Take-Two Interactive",
            "na_sales": 5.0,
            "eu_sales": 4.0,
            "jp_sales": 0.5
        }
        response = self.client.post('/api/predict', data=json.dumps(pred_payload), content_type='application/json')
        self.assertEqual(response.status_code, 200)
        data = json.loads(response.data)
        self.assertTrue(data['success'])
        pred_sales = data['data']['predicted_global_sales_millions']
        self.assertGreater(pred_sales, 9.0)
        print(f"PASS: AI Model predicted {pred_sales}M global sales for AAA Action title.")

    def test_08_csv_export(self):
        response = self.client.get('/api/export')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, 'text/csv')
        self.assertIn(b'Wii Sports', response.data)
        print("PASS: CSV Export file generated and formatted properly.")

if __name__ == '__main__':
    unittest.main()
