import unittest
import json
from backend.optimizer import plan, city_name
from backend.lambda_function import lambda_handler

class JourneyTests(unittest.TestCase):
    def setUp(self):
        self.payload={"origin":"Kadapa","destination":"Hyderabad","budget":2000,"modes":["train","bus","cab"],"priority":"fastest","departure":"08:00"}
    def test_connection_and_price(self):
        result=plan(self.payload)
        best=result["routes"][0]
        self.assertEqual([l["id"] for l in best["legs"]],["T01","T02"])
        self.assertEqual(best["cost"],470)
        self.assertEqual(best["duration"],390)
    def test_delay(self):
        result=plan({**self.payload,"disruption":{"id":"T01","type":"delay","minutes":90}})
        self.assertEqual([l["id"] for l in result["routes"][0]["legs"]],["T01","C01"])
        self.assertEqual(result["recovery"]["city"],"Kurnool")
        self.assertEqual(result["recovery"]["remaining_budget"],1820)
        self.assertTrue(all(r["legs"][0]["from"]=="Kurnool" for r in result["recovery"]["options"]))
    def test_cancellation(self):
        result=plan({**self.payload,"disruption":{"id":"T01","type":"cancel"}})
        self.assertTrue(all(l["id"]!="T01" for r in result["routes"] for l in r["legs"]))
    def test_budget(self):
        result=plan({**self.payload,"budget":450})
        self.assertEqual(result["routes"],[])
    def test_mode(self):
        result=plan({**self.payload,"modes":["bus"]})
        self.assertTrue(result["routes"])
        self.assertTrue(all(l["mode"]=="bus" for r in result["routes"] for l in r["legs"]))
    def test_fog(self):
        result=plan({**self.payload,"climate":{"visibility":150,"code":45,"aqi":165}})
        self.assertEqual(result["connection_buffer"],45)
        self.assertIn("fog",result["climate_advice"][0])
    def test_aliases(self):
        self.assertEqual(city_name("Vizag"),"Visakhapatnam")
        self.assertEqual(city_name("Bangalore"),"Bengaluru")
    def test_unsupported(self):
        result=plan({**self.payload,"destination":"Delhi"})
        self.assertFalse(result["supported"])
        self.assertEqual(result["routes"],[])
    def test_invalid(self):
        for payload in [{**self.payload,"budget":-1},{**self.payload,"departure":"25:00"},{**self.payload,"modes":[]},{**self.payload,"origin":"Hyderabad"}]:
            with self.assertRaises(ValueError):plan(payload)
    def test_deadline(self):
        self.assertEqual(plan({**self.payload,"deadline":"13:00"})["routes"],[])
    def test_lambda(self):
        result=lambda_handler({"rawPath":"/api/journeys","requestContext":{"http":{"method":"POST"}},"body":json.dumps(self.payload)},None)
        self.assertEqual(result["statusCode"],200)
        self.assertEqual(json.loads(result["body"])["routes"][0]["cost"],470)
        self.assertEqual(lambda_handler({"rawPath":"/","requestContext":{"http":{"method":"GET"}}},None)["statusCode"],200)
        self.assertEqual(lambda_handler({"rawPath":"/../data/routes.json","requestContext":{"http":{"method":"GET"}}},None)["statusCode"],404)

if __name__=="__main__":unittest.main()
