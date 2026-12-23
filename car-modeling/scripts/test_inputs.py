"""Run with python3 -B scripts/test_inputs.py. No network or renderer required."""
import unittest
import tempfile
from copy import deepcopy
from pathlib import Path
from car import catalog, resolve, validate, new_dir

class CheckInput(unittest.TestCase):
    def setUp(self):
        self.cars=catalog()

    def test_catalog(self):
        for slug,model in self.cars.items():
            validate(model)
            for term in [slug,model['name'],*model['aliases']]:
                self.assertEqual(resolve(term,self.cars)[0],slug)
        for name,slug in [('理想 L6 2024 Pro','l6'),('小米　ＳＵ７','su7'),('mega-home','mega-home')]:
            self.assertEqual(resolve(name,self.cars)[0],slug)

    def test_other_trim(self):
        for term in ['小米 SU7 Ultra','L6 Max','理想 MEGA Ultra','理想 L6 2025','SU7 Pro','']:
            self.assertIsNone(resolve(term,self.cars))
        with self.assertRaises(ValueError):
            validate(dict(self.cars['mega-home'],name='另一款车'))

    def test_physics_and_assembly(self):
        for field,value in [('size',[4997,1963,1455,6000]),('tracks',[2000,2000]),('seats',[2,3,2]),
                            ('tyre',[245,45,0]),('doors',['DoorFL']*5),
                            ('motion',{'DoorRL':{'angle':0}}),('shape',{'seams':[]})]:
            entry=deepcopy(self.cars['su7'])
            entry[field]=value
            with self.assertRaises(ValueError):validate(entry)

    def test_output_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/'keep').write_text('unchanged')
            with self.assertRaises(FileExistsError):new_dir(root,'l6')
            self.assertEqual((root/'keep').read_text(),'unchanged')

if __name__=='__main__':unittest.main()
