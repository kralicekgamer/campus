from django.test import TestCase
from rest_framework.test import APIClient


class TeamApiTests(TestCase):
    def test_team_endpoint_returns_migrated_team_and_members(self):
        response = APIClient().get("/api/team")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "name": "Kernel Panic",
            "members": [
                {"name": "Matěj Adamec"},
                {"name": "Ondřej Haluška"},
                {"name": "Roman Vítek"},
            ],
        })
