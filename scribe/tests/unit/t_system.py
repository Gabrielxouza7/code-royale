"""
System endpoints: health and build metadata.
"""

# --- IMPORTS ---
from fastapi.testclient import TestClient
from src.main import app
from src.system import Health
from src.system import Info


# --- TESTS ---
def test_reports_health_and_build() -> None:

    # no lifespan: the state is set by hand, nothing connects
    app.state.health = Health(status='OK')
    app.state.info = Info(
        name='Scribe', description='', version='0.1.0', extra={}
    )
    client = TestClient(app)

    assert client.get('/system/health').json() == {'status': 'OK'}
    assert client.get('/system/info').json()['name'] == 'Scribe'
