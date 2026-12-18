import pytest

from tests.make_fixtures import FIX, make_all


@pytest.fixture(scope="session", autouse=True)
def fixtures():
    make_all()
    return FIX
