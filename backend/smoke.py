from fastapi.testclient import TestClient
from app.main import app

with TestClient(app) as c:
    print('health', c.get('/api/health').status_code, c.get('/api/health').json())
    r = c.post('/api/auth/demo-session', json={'email':'demo@careerpilot.app','name':'Demo Candidate'})
    print('demo', r.status_code)
    token = r.json()['access_token']
    h = {'Authorization': 'Bearer ' + token}
    print('me', c.get('/api/auth/me', headers=h).status_code)
    p = c.get('/api/profile', headers=h)
    print('profile', p.status_code, p.json().get('profile_completion'))
    upd = c.put('/api/profile', headers=h, json={
        'full_name':'Demo Candidate','education_qualification':"Bachelor's degree",'degree':'B.Tech',
        'specialization':'Computer Science','college_name':'Demo Institute','graduation_year':2026,
        'cgpa':7.8,'skills':['Python','SQL','Power BI','Git & GitHub'],
        'preferred_roles':['Data Analyst'],'preferred_locations':['Hyderabad'],
        'work_mode':'hybrid','onboarding_completed':True,
        'projects':[{'title':'Sales dashboard','description':'Built a Power BI dashboard','tech_stack':['Power BI','SQL']}]
    })
    print('profile update', upd.status_code, upd.json().get('profile_completion'))
    opps = c.get('/api/opportunities?sort=best_match&page_size=3', headers=h)
    print('opps', opps.status_code, opps.json().get('total'), [i['title'] for i in opps.json().get('items',[])])
    m = c.post('/api/matching/analyze', headers=h, json={})
    print('match', m.status_code, m.json().get('summary'))
    d = c.get('/api/dashboard', headers=h)
    print('dashboard', d.status_code, d.json().get('stats'))
    s = c.get('/api/skills', headers=h)
    print('skills', s.status_code, len(s.json().get('catalog',[])), s.json().get('gaps'))
    rm = c.post('/api/skills/roadmap', headers=h, json={'target_role':'Data Analyst','daily_minutes':60})
    print('roadmap', rm.status_code, rm.json().get('progress_percent'))
    n = c.get('/api/notifications', headers=h)
    print('notifications', n.status_code, n.json().get('unread_count'))

