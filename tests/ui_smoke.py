"""Optional browser verification: run `npm start`, then `python tests/ui_smoke.py`.

Requires Python Playwright and a Chromium installation. Screenshots go to .preview/.
"""
import json
import csv
import io
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.preview'
OUT.mkdir(exist_ok=True)
URL = os.environ.get('SHIJI_URL', 'http://127.0.0.1:4173')
KEY = 'shiji-ledger-v1'


def read_state(page):
    return page.evaluate('(key) => JSON.parse(localStorage.getItem(key))', KEY)


def assert_no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.evaluate('({width:innerWidth, scroll:document.documentElement.scrollWidth})')


def go(page, route):
    if route in ['budgets', 'settings']:
        page.locator('.book-menu summary').click()
        page.locator(f'.book-menu a[href="#{route}"]').click()
    elif route == 'transactions':
        page.goto(URL + '/#transactions')
    else:
        page.locator(f'[data-view={route}]').click()


def open_entry_details(page):
    if not page.locator('#entry-extra-fields').evaluate('(element) => element.open'):
        page.locator('#entry-extra-fields summary').click()


def main():
    errors = []
    with sync_playwright() as p:
        executable = os.environ.get('CHROMIUM_PATH')
        if not executable:
            # Reuse an installed full Chromium when the matching headless shell is absent.
            candidates = sorted((Path(os.environ.get('LOCALAPPDATA', '')) / 'ms-playwright').glob('chromium-*/chrome-win64/chrome.exe'))
            executable = str(candidates[-1]) if candidates else None
        browser = p.chromium.launch(**({'executable_path': executable} if executable else {}))
        context = browser.new_context(viewport={'width': 1440, 'height': 1050}, timezone_id='Asia/Shanghai', accept_downloads=True, reduced_motion='reduce')
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(URL)
        expect(page.locator('.ledger-balance')).to_be_visible()
        expect(page.locator('.navigation a')).to_have_count(3)
        assert len(read_state(page)['entries']) == 3
        assert read_state(page)['demo']
        page.screenshot(path=str(OUT / 'desktop.png'), full_page=True)
        baseline = read_state(page)
        baseline_count = len(baseline['entries'])
        print('PASS: simple ledger and initial data')

        # Invalid amount, creating an entry, persistence, editing and deleting.
        page.keyboard.press('n')
        expect(page.locator('#entry-dialog')).to_be_visible()
        page.locator('#entry-form button[type=submit]').click()
        expect(page.locator('#entry-error')).not_to_be_empty()
        page.locator('#entry-amount').fill('12.34')
        open_entry_details(page)
        page.locator('#entry-note').fill('浏览器验证：咖啡')
        page.locator('#entry-form button[type=submit]').click()
        expect(page.locator('#entry-dialog')).not_to_be_visible()
        assert len(read_state(page)['entries']) == baseline_count + 1
        assert read_state(page)['entries'][-1]['amount'] == 1234
        page.reload()
        assert len(read_state(page)['entries']) == baseline_count + 1
        go(page, 'transactions')
        page.locator('#search-input').fill('浏览器验证：咖啡')
        expect(page.locator('.ledger-table tbody tr')).to_have_count(1)
        page.locator('.desktop-ledger-rows [data-action=edit-entry]').click()
        page.locator('#entry-amount').fill('19.99')
        page.locator('#entry-form button[type=submit]').click()
        assert read_state(page)['entries'][-1]['amount'] == 1999
        expect(page.locator('.ledger-table')).to_contain_text('19.99')
        page.locator('.desktop-ledger-rows [data-action=edit-entry]').click()
        page.locator('#delete-entry').click()
        expect(page.locator('#confirm-dialog')).to_be_visible()
        page.locator('#confirm-button').click()
        assert len(read_state(page)['entries']) == baseline_count
        expect(page.locator('.empty-state')).to_be_visible()
        print('PASS: amount validation, create, reload, edit, delete and search')

        # Continuous input and income classification.
        page.locator('[data-action=new-entry]').first.click()
        page.locator('[data-entry-type=income]').click()
        page.locator('[data-category-id=bonus]').click()
        page.locator('#entry-amount').fill('20.10')
        open_entry_details(page)
        page.locator('#entry-note').fill('连续记账验证一')
        page.locator('[data-action=save-another]').click()
        expect(page.locator('#entry-dialog')).to_be_visible()
        expect(page.locator('#entry-amount')).to_have_value('')
        page.locator('#entry-amount').fill('30.20')
        open_entry_details(page)
        page.locator('#entry-note').fill('连续记账验证二')
        page.locator('#entry-form button[type=submit]').click()
        assert len(read_state(page)['entries']) == baseline_count + 2
        assert read_state(page)['entries'][-1]['category'] == 'bonus'
        print('PASS: income and continuous entry')

        # Filter, page and CSV contents reflect the same result.
        page.locator('#search-input').fill('')
        expect(page.locator('.ledger-table tbody tr')).to_have_count(min(10, baseline_count + 2))
        page.locator('[data-filter-type=income]').click()
        page.locator('[data-select-id="category-filter"] .compact-select-trigger').click()
        page.locator('.compact-select-dialog').get_by_role('option', name='奖金', exact=True).click()
        expect(page.locator('.ledger-table tbody tr')).to_have_count(2)
        with page.expect_download() as event:
            page.locator('[data-action=export-csv]').click()
        csv = Path(event.value.path()).read_text(encoding='utf-8-sig')
        assert '连续记账验证一' in csv and '连续记账验证二' in csv
        assert '本月房租' not in csv
        print('PASS: filters and filtered CSV export')

        # Budget validation and persistence, including another month.
        go(page, 'budgets')
        page.locator('[data-action=edit-budget]').first.click()
        page.locator('#budget-total').fill('10')
        page.locator('#budget-form button[type=submit]').click()
        expect(page.locator('#budget-error')).to_contain_text('不能超过')
        page.locator('#budget-total').fill('9000')
        page.locator('#budget-fields input[name=food]').fill('1600')
        page.locator('#budget-form button[type=submit]').click()
        current_month = page.locator('#month-picker').input_value()
        assert read_state(page)['budgets'][current_month]['total'] == 900000
        page.locator('[data-action=next-month]').click()
        expect(page.locator('.budget-overview')).to_contain_text('暂未设置')
        page.locator('[data-action=previous-month]').click()
        print('PASS: budget validation and independent monthly budgets')

        # Appearance, XSS escaping, backup and restoration.
        go(page, 'settings')
        page.locator('#book-name-form input').fill('<img src=x onerror=1>')
        page.locator('#book-name-form button').click()
        assert page.locator('#sidebar-book-name img').count() == 0
        page.locator('[data-theme-option=blue]').click()
        expect(page.locator('body')).to_have_attribute('data-theme', 'blue')
        with page.expect_download() as event:
            page.locator('.settings-stack [data-action=export-backup]').click()
        backup_path = OUT / 'test-backup.csv'
        event.value.save_as(str(backup_path))
        saved = list(csv.DictReader(io.StringIO(backup_path.read_text(encoding='utf-8-sig'))))
        assert len([row for row in saved if row['记录类型'] == '流水']) == baseline_count + 2
        page.locator('.settings-data-options summary').click()
        page.locator('.settings-stack [data-action=clear-data]').click()
        page.locator('#confirm-button').click()
        page.reload()
        assert read_state(page)['entries'] == []
        assert not read_state(page)['demo']
        page.locator('[data-view=overview]').click()
        expect(page.locator('.activity-section .empty-state')).to_be_visible()
        page.locator('#import-file').set_input_files(str(backup_path))
        expect(page.locator('#confirm-dialog')).to_be_visible()
        page.locator('#confirm-button').click()
        assert len(read_state(page)['entries']) == baseline_count + 2
        print('PASS: appearance, escaping, backup, clear and restore')

        # A second tab must not silently overwrite a changed ledger.
        second = context.new_page()
        second.goto(URL)
        page.locator('[data-action=new-entry]').first.click()
        page.locator('#entry-amount').fill('1.00')
        go(second, 'settings')
        second.locator('#book-name-form input').fill('另一页更新')
        second.locator('#book-name-form button').click()
        page.locator('#entry-form button[type=submit]').click()
        expect(page.locator('#entry-error')).to_contain_text('另一页面更新')
        assert read_state(page)['bookName'] == '另一页更新'
        page.locator('[data-action=close-entry]').click()
        second.close()
        print('PASS: concurrent tab conflict protection')

        # Screenshots use clean demo data and all responsive routes are inspected.
        page.evaluate('(state) => localStorage.setItem("shiji-ledger-v1", JSON.stringify(state))', baseline)
        page.goto(URL + '/#overview')
        page.reload()
        for width, height in [(1440,1050),(1024,900),(768,1024),(390,844),(320,740)]:
            page.set_viewport_size({'width':width, 'height':height})
            for route in ['overview','transactions','favors','reminders','budgets','settings']:
                go(page, route)
                assert_no_overflow(page)
                if width == 1440:
                    page.screenshot(path=str(OUT / f'{route}.png'), full_page=True)
            page.locator('[data-view=overview]').click()
            if width in [1440,390]:
                page.screenshot(path=str(OUT / ('desktop.png' if width==1440 else 'mobile.png')), full_page=width==1440)
        page.set_viewport_size({'width':390,'height':844})
        page.locator('[data-action=new-entry]').first.click()
        page.locator('#entry-amount').fill('28.50')
        open_entry_details(page)
        page.locator('#entry-note').fill('好好吃一顿午饭')
        page.screenshot(path=str(OUT / 'entry-mobile.png'), full_page=False)
        assert_no_overflow(page)
        page.locator('[data-action=close-entry]').click()
        print('PASS: all views at 1440, 1024, 768, 390 and 320px; mobile dialog')

        # Corrupt storage stays untouched and can be downloaded before recovery.
        raw = '{broken backup'
        page.evaluate('(raw) => localStorage.setItem("shiji-ledger-v1", raw)',raw)
        page.reload()
        expect(page.locator('#recovery-banner')).to_be_visible()
        assert page.evaluate('(key) => localStorage.getItem(key)',KEY) == raw
        with page.expect_download() as event:
            page.locator('[data-action=export-raw]').click()
        assert Path(event.value.path()).read_text(encoding='utf-8') == raw
        page.locator('[data-action=rebuild-data]').click()
        page.locator('#confirm-button').click()
        assert read_state(page)['entries'] == []
        print('PASS: damaged-data preservation and recovery')
        temporary_context = browser.new_context(viewport={'width':390,'height':844})
        temporary_page = temporary_context.new_page()
        temporary_page.add_init_script("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked storage'); } });")
        temporary_page.goto(URL)
        expect(temporary_page.locator('#storage-status')).to_contain_text('临时模式')
        temporary_page.locator('[data-action=new-entry]').first.click()
        temporary_page.locator('#entry-amount').fill('1.25')
        temporary_page.locator('#entry-form button[type=submit]').click()
        expect(temporary_page.locator('#entry-dialog')).not_to_be_visible()
        temporary_context.close()
        print('PASS: temporary mode with unavailable browser storage')
        assert errors == [], errors
        context.close()
        browser.close()
    print('PASS: browser verification completed, no JavaScript errors')


if __name__ == '__main__':
    main()
