"""Check actual file input, local video review and export using the bundled palm fixtures."""
import csv
import io
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
samples=Path(sys.argv[1])


def run(browser):
    page=browser.new_page(viewport={'width':390,'height':850},is_mobile=True,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((ROOT/'build/PalmPulse-Offline.html').as_uri()+'?lang=en')
    page.context.set_offline(True)
    page.set_default_timeout(8000)
    for name in ('Synthetic-74BPM','Synthetic-Flicker'):
        assert page.is_hidden('#clipReview')
        file=next(samples.glob(name+'.*'))
        page.set_input_files('#file',str(file))
        page.wait_for_selector('#clipReview',state='attached')
        page.wait_for_selector('#clipReview summary:visible',timeout=65000)
        page.click('#clipReview summary')
        page.wait_for_selector('#clipSegments button')
        page.click('#clipSegments button')
        assert abs(float(page.input_value('#seek'))-5)<.01
        text=page.inner_text('#clipReview')
        assert not re.search('[一-鿿]',text),text
        if not page.is_disabled('#clipAdd'):
            ref='time_s,bpm\n'+'\n'.join(str(i)+',74' for i in range(15))
            page.set_input_files('#clipCSV',{'name':'ref.csv','mimeType':'text/csv','buffer':ref.encode()})
            page.wait_for_selector('#clipClear:visible')
        with page.expect_download() as result:
            page.click('#clipExport')
        data=list(csv.DictReader(io.StringIO(result.value.path().read_text('utf-8-sig'))))
        assert len(data)==1
        if name=='Synthetic-74BPM':
            assert abs(float(data[0]['pos_bpm'])-74)<=2,data
            if data[0]['reference_bpm']:
                assert abs(float(data[0]['delta_bpm']))<=2
        else:
            assert not data[0]['pos_bpm'] and not data[0]['delta_bpm'],data
        page.click('#language')
        assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
        page.click('#language')
        page.click('#reset')
        assert page.is_hidden('#clipReview') and page.locator('#clipSegments button').count()==0
        assert not errors,errors
        print(name,data[0]['status'],data[0]['pos_bpm'],data[0]['reference_status'],flush=True)
    page.close()


if __name__=='__main__':
    with sync_playwright() as driver:
        b=driver.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
        run(b)
        b.close()
