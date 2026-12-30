"""CPU-only compositor test with moving charts and sine tones. Not an AI ad."""
import json, subprocess, tempfile, unittest
from pathlib import Path
import render
class RenderTests(unittest.TestCase):
    def test_cli_reference_paths(self):
        p=Path('/tmp/wan')
        cmd=render.wan_command(p,p/'checkpoint',[p/'product.jpg',p/'model.jpg'],p/'out.mp4','Motion prompt',42)
        self.assertIn('vace-1.3B',cmd)
        self.assertEqual(cmd[cmd.index('--src_ref_images')+1],'/tmp/wan/product.jpg,/tmp/wan/model.jpg')
        self.assertEqual(cmd[cmd.index('--size')+1],'480*832')
    def test_no_unauthorized_model(self):
        with tempfile.TemporaryDirectory() as d:
            work=Path(d); spec=work/'job.json'
            spec.write_text(json.dumps({'kind':'growthops-ugc','version':1,'brief':{'product':'mug','benefit':'steel','cta':'shop','consent':False},'images':{'model':'data'},'scenes':[{}]*4}))
            with self.assertRaisesRegex(ValueError,'permission'):render.load_job(spec,work)
    def test_compose_actual_moving_fixture(self):
        with tempfile.TemporaryDirectory() as d:
            work=Path(d);shot=work/'motion.mp4';voice=work/'tone.wav';result=work/'result.mp4'
            render.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=480x832:rate=16','-t','5','-c:v','libx264','-preset','ultrafast',str(shot)])
            render.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','sine=frequency=440:sample_rate=24000','-t','2',str(voice)])
            render.finish([shot]*4,[voice]*4,['Meet the product.','See it close up.','Stainless steel.','Explore the collection.'],result,work)
            info=render.probe(result)
            v=next(s for s in info['streams'] if s['codec_type']=='video')
            self.assertEqual((v['width'],v['height']),(720,1280));self.assertEqual(v['codec_name'],'h264')
            self.assertTrue(any(s['codec_name']=='aac' for s in info['streams']))
            self.assertAlmostEqual(float(info['format']['duration']),20,delta=.5)
            print('Verified moving-fixture MP4: '+str(info['format']['duration'])+' s, '+v['codec_name']+', 720x1280, AAC')
if __name__=='__main__':unittest.main()
