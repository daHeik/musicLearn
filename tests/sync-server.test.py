import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('sync_server', Path(__file__).resolve().parents[1] / 'server/sync_server.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def event(i, kind, **kw):
    return dict(id=f'{i:032x}', type=kind, **kw)


def baseline(credits=2):
    return dict(config={'rewardEvery': 2}, records={}, mcRecords={}, reward={'availablePlays': credits, 'totalEarned': 0}, today=None)


class SyncTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.store = module.Store(self.tmp.name + '/test.sqlite3')
        self.a = self.store.call('create', {'profile': baseline(), 'name': 'iPad'})

    def tearDown(self):
        self.tmp.cleanup()

    def test_pair_once_expiry_auth_and_revoke(self):
        code = self.store.call('pair', {}, self.a['token'])['code']
        b = self.store.call('join', {'code': code, 'name': 'Telefon'})
        with self.assertRaises(ValueError):
            self.store.call('join', {'code': code})
        with self.assertRaises(PermissionError):
            self.store.call('sync', {}, 'bad')
        self.store.call('revoke', {'deviceId': b['deviceId']}, self.a['token'])
        with self.assertRaises(PermissionError):
            self.store.call('sync', {}, b['token'])

    def test_events_are_idempotent(self):
        answer = event(1, 'answer', card='bezirke-alle', correct=True, elapsed=500, learn=20, day='2026-12-13', direction='write')
        spend = event(2, 'spend')
        for _ in range(2):
            result = self.store.call('sync', {'events': [answer, spend], 'reserve': False}, self.a['token'])
            self.assertEqual(len(result['events']), 2)
            self.assertEqual(result['wallet'], 0)

    def test_learning_time_buys_games(self):
        # 'rewardEvery' is minutes: 2 here. 110 s are not enough, 120 s give one game.
        def pool(n,learn,correct):
            e=event(100+n,'answer',card='grund-metrum',correct=correct,elapsed=1,learn=learn,day='2026-12-13',direction='mc')
            return self.store.call('sync',{'events':[e],'reserve':False},self.a['token'])['pool']
        start=self.store.call('sync',{'reserve':False},self.a['token'])['pool']
        self.assertEqual(pool(1,60,True),start);self.assertEqual(pool(2,50,False),start)
        self.assertEqual(pool(3,10,True),start+1)
        with self.assertRaises(ValueError):pool(4,3600,True)

    def test_time_of_wrong_test_answers_counts(self):
        start=self.store.call('sync',{'reserve':False},self.a['token'])['pool']
        events=[event(200+n,'miss',day='2026-12-17',learn=60) for n in range(2)]
        self.assertEqual(self.store.call('sync',{'events':events,'reserve':False},self.a['token'])['pool'],start+1)
        with self.assertRaises(ValueError):
            self.store.call('sync',{'events':[event(210,'miss',day='2026-12-17',learn=3600)],'reserve':False},self.a['token'])

    def test_game_prize_is_paid_once_a_day_for_all_devices(self):
        # Two devices win on the same day, one of them offline: one prize of three credits.
        start=self.store.call('sync',{'reserve':False,'release':True},self.a['token'])['pool']
        code=self.store.call('pair',{},self.a['token'])['code'];b=self.store.call('join',{'code':code})
        self.store.call('sync',{'reserve':False,'release':True},b['token'])
        win=event(60,'win',day='2026-12-15')
        def pool(events,token):return self.store.call('sync',{'events':events,'reserve':False},token)['pool']
        self.assertEqual(pool([win],self.a['token']),start+3);self.assertEqual(pool([win],self.a['token']),start+3)
        self.assertEqual(pool([event(61,'win',day='2026-12-15')],b['token']),start+3)
        self.assertEqual(pool([event(62,'win',day='2026-12-16')],b['token']),start+6)
        for bad in ['', 'heute', '2026-13-40', None, 5]:
            with self.assertRaises(ValueError):self.store.call('sync',{'events':[event(63,'win',day=bad)]},self.a['token'])
        # A prize already in the starting profile counts as well.
        p=baseline();p['reward']['kioskWonDay']='2026-12-15';c=self.store.call('create',{'profile':p})
        before=self.store.call('sync',{'reserve':False},c['token'])['pool'];self.assertEqual(pool([event(64,'win',day='2026-12-15')],c['token']),before)


if __name__ == '__main__':
    unittest.main()
