from unittest.mock import patch

from django.db import OperationalError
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

    def test_health_endpoint_returns_ok(self):
        response = APIClient().get("/api/v1/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_health_endpoint_reports_database_loading(self):
        with patch(
            "buffet.urls.connection.cursor",
            side_effect=OperationalError("Database is unavailable"),
        ):
            response = APIClient().get("/api/v1/health")

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "loading"})
