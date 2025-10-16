import requests
import sys
import json
from datetime import datetime

class SilkHubAPITester:
    def __init__(self, base_url="https://silkhub-games.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASSED" if success else "❌ FAILED"
        print(f"{status} - {name}")
        if details:
            print(f"   Details: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}, Expected: {expected_status}"
            
            if not success:
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:200]}"
            
            self.log_test(name, success, details)
            
            if success:
                try:
                    return True, response.json()
                except:
                    return True, {}
            else:
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test admin login with correct credentials"""
        print("\n🔐 Testing Admin Authentication...")
        
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"username": "kat911", "password": "kat911"}
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.log_test("Token Extraction", True, "JWT token obtained successfully")
            return True
        else:
            self.log_test("Token Extraction", False, "No access token in response")
            return False

    def test_admin_login_invalid(self):
        """Test admin login with invalid credentials"""
        success, _ = self.run_test(
            "Admin Login (Invalid Credentials)",
            "POST",
            "auth/login",
            401,
            data={"username": "wrong", "password": "wrong"}
        )
        return success

    def test_create_game(self):
        """Test creating a new game"""
        print("\n🎮 Testing Game CRUD Operations...")
        
        game_data = {
            "name": "Test Game",
            "logoUrl": "https://example.com/logo.jpg",
            "bannerUrl": "https://example.com/banner.jpg",
            "description": "This is a test game for API testing",
            "downloadLink": "https://example.com/download",
            "status": "draft"
        }
        
        success, response = self.run_test(
            "Create Game",
            "POST",
            "games",
            201,
            data=game_data
        )
        
        if success and 'id' in response:
            self.test_game_id = response['id']
            return True, response['id']
        return False, None

    def test_get_all_games(self):
        """Test getting all games (admin endpoint)"""
        success, response = self.run_test(
            "Get All Games (Admin)",
            "GET",
            "games",
            200
        )
        
        if success:
            games_count = len(response) if isinstance(response, list) else 0
            self.log_test("Games List Validation", True, f"Retrieved {games_count} games")
        
        return success

    def test_get_published_games(self):
        """Test getting published games (public endpoint)"""
        # Temporarily remove token for public endpoint test
        temp_token = self.token
        self.token = None
        
        success, response = self.run_test(
            "Get Published Games (Public)",
            "GET",
            "games/published",
            200
        )
        
        # Restore token
        self.token = temp_token
        
        if success:
            games_count = len(response) if isinstance(response, list) else 0
            self.log_test("Published Games Count", True, f"Retrieved {games_count} published games")
        
        return success

    def test_search_games(self):
        """Test search functionality"""
        # Test search with query parameter
        temp_token = self.token
        self.token = None
        
        url = f"{self.api_url}/games/published?search=test"
        try:
            response = requests.get(url, timeout=10)
            success = response.status_code == 200
            self.log_test("Search Games", success, f"Search query executed, status: {response.status_code}")
        except Exception as e:
            self.log_test("Search Games", False, f"Exception: {str(e)}")
            success = False
        
        self.token = temp_token
        return success

    def test_get_specific_game(self, game_id):
        """Test getting a specific game"""
        if not game_id:
            self.log_test("Get Specific Game", False, "No game ID available")
            return False
            
        # Test without token (public endpoint)
        temp_token = self.token
        self.token = None
        
        success, response = self.run_test(
            "Get Specific Game",
            "GET",
            f"games/{game_id}",
            200
        )
        
        self.token = temp_token
        return success

    def test_update_game(self, game_id):
        """Test updating a game"""
        if not game_id:
            self.log_test("Update Game", False, "No game ID available")
            return False
            
        update_data = {
            "name": "Updated Test Game",
            "status": "published"
        }
        
        success, response = self.run_test(
            "Update Game",
            "PUT",
            f"games/{game_id}",
            200,
            data=update_data
        )
        
        return success

    def test_download_increment(self, game_id):
        """Test download counter increment"""
        if not game_id:
            self.log_test("Download Increment", False, "No game ID available")
            return False
            
        # Test without token (public endpoint)
        temp_token = self.token
        self.token = None
        
        success, response = self.run_test(
            "Download Counter Increment",
            "POST",
            f"games/{game_id}/download",
            200
        )
        
        self.token = temp_token
        return success

    def test_delete_game(self, game_id):
        """Test deleting a game"""
        if not game_id:
            self.log_test("Delete Game", False, "No game ID available")
            return False
            
        success, response = self.run_test(
            "Delete Game",
            "DELETE",
            f"games/{game_id}",
            200
        )
        
        return success

    def test_unauthorized_access(self):
        """Test endpoints that require authentication without token"""
        print("\n🔒 Testing Authorization...")
        
        # Temporarily remove token
        temp_token = self.token
        self.token = None
        
        # Test creating game without auth
        success, _ = self.run_test(
            "Create Game (Unauthorized)",
            "POST",
            "games",
            401,
            data={"name": "Test", "logoUrl": "test", "bannerUrl": "test", "description": "test", "downloadLink": "test"}
        )
        
        # Test getting all games without auth
        success2, _ = self.run_test(
            "Get All Games (Unauthorized)",
            "GET",
            "games",
            401
        )
        
        # Restore token
        self.token = temp_token
        
        return success and success2

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting SilkHub API Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 50)
        
        # Test authentication
        if not self.test_admin_login():
            print("❌ Authentication failed - stopping tests")
            return False
        
        self.test_admin_login_invalid()
        
        # Test unauthorized access
        self.test_unauthorized_access()
        
        # Test game CRUD operations
        success, game_id = self.test_create_game()
        
        self.test_get_all_games()
        self.test_get_published_games()
        self.test_search_games()
        
        if game_id:
            self.test_get_specific_game(game_id)
            self.test_update_game(game_id)
            self.test_download_increment(game_id)
            # Delete the test game last
            self.test_delete_game(game_id)
        
        # Print summary
        print("\n" + "=" * 50)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        # Save detailed results
        with open('/app/backend_test_results.json', 'w') as f:
            json.dump({
                'summary': {
                    'total_tests': self.tests_run,
                    'passed_tests': self.tests_passed,
                    'success_rate': (self.tests_passed/self.tests_run)*100,
                    'timestamp': datetime.now().isoformat()
                },
                'test_results': self.test_results
            }, f, indent=2)
        
        return self.tests_passed == self.tests_run

def main():
    tester = SilkHubAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())