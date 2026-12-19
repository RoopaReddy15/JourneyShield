import unittest
import json
from backend.optimizer import plan, city_name, ROUTES, CITIES, MODES
from backend.lambda_function import lambda_handler
from backend.api import handle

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
        result=plan({**self.payload,"destination":"Port Blair"})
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


    def test_expanded_network(self):
        self.assertGreaterEqual(len(CITIES),30)
        self.assertGreaterEqual(len(ROUTES),100)
        self.assertEqual(len({row[0] for row in ROUTES}),len(ROUTES))
        for row in ROUTES:
            self.assertIn(row[3],MODES)
            self.assertGreater(row[5],0)
            self.assertGreaterEqual(row[6],0)
        status,data=handle("GET","/api/network")
        self.assertEqual(status,200)
        self.assertEqual(data["service_count"],len(ROUTES))
    def test_expanded_aliases(self):
        self.assertEqual(city_name("Bombay"),"Mumbai")
        self.assertEqual(city_name("New Delhi"),"Delhi")
        self.assertEqual(city_name("Calcutta"),"Kolkata")
        self.assertEqual(city_name("Cochin"),"Kochi")
    def test_mumbai_winter_and_delay(self):
        p={**self.payload,"origin":"Mumbai","destination":"Hyderabad","budget":3500,
           "modes":["train","bus","cab","flight","metro"],"climate":{"visibility":150,"code":45,"aqi":165}}
        result=plan(p)
        self.assertEqual([l["id"] for l in result["routes"][0]["legs"]],["X001","X002"])
        self.assertEqual(result["routes"][0]["cost"],1200)
        self.assertEqual(result["connection_buffer"],45)
        delayed=plan({**p,"disruption":{"id":"X001","type":"delay","minutes":90}})
        self.assertEqual(delayed["routes"][0]["legs"][0]["id"],"X004")
        self.assertEqual(delayed["recovery"]["city"],"Pune")
        self.assertEqual(delayed["recovery"]["remaining_budget"],3050)
        self.assertEqual(delayed["recovery"]["options"][0]["legs"][0]["id"],"X003")
    def test_mumbai_high_budget_modes(self):
        p={**self.payload,"origin":"Mumbai","destination":"Hyderabad","budget":6000,
           "modes":["flight","bus","metro","cab"],"climate":{"visibility":150,"code":45}}
        result=plan(p)
        self.assertTrue(result["routes"])
        self.assertIn("flight",[l["mode"] for l in result["routes"][0]["legs"]])
        self.assertTrue(all(r["cost"]<=6000 for r in result["routes"]))
    def test_delhi_coverage(self):
        p={**self.payload,"origin":"Delhi","destination":"Hyderabad","budget":8000,"modes":["train","flight","bus","cab","metro"]}
        result=plan(p)
        self.assertTrue(result["supported"])
        self.assertTrue(result["routes"])

if __name__=="__main__":unittest.main()
