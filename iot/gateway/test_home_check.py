import json
import unittest
from types import SimpleNamespace

from bridge import BrokerBridge


class HomeCheckTest(unittest.TestCase):
    def setUp(self):
        self.bridge = BrokerBridge()
        self.bridge.connected = True

    def send(self, kind, payload, retained=False):
        message = SimpleNamespace(topic=f"home/window-sensor/{kind}",
                                  payload=json.dumps(payload).encode(), retain=retained)
        self.bridge._on_message(None, None, message)
        return self.bridge.device_state("window-sensor")

    def test_window_and_reconnect(self):
        self.assertEqual(self.bridge.device_state("window-sensor")["homeCheckSource"], "empty")
        for opened in (True, False):
            state = self.send("telemetry", {"doorOpen": opened})
            self.assertEqual(state["homeCheckSource"], "sample")
            self.assertEqual(state["telemetry"]["doorOpen"], opened)
        self.assertEqual(self.send("status", {"online": False})["homeCheckSource"], "offline")
        self.assertEqual(self.send("status", {"online": True})["homeCheckSource"], "waiting")
        self.bridge._on_disconnect(None, None, None, None, None)
        self.assertFalse(self.bridge.device_state("window-sensor")["brokerConnected"])
        self.bridge.connected = True
        self.assertEqual(self.send("telemetry", {"doorOpen": False}, True)["homeCheckSource"], "waiting")
        self.assertEqual(self.send("telemetry", {"doorOpen": True})["homeCheckSource"], "sample")
        self.assertNotIn("homeCheckSource", self.bridge.device_state("smart-plug"))
