from datetime import datetime, timedelta
import uuid

from models.apprentissage import Progression
from services.progression_services import appliquer_sm2


def _nouvelle_progression() -> Progression:
    return Progression(
        user_id=uuid.uuid4(),
        mot_id=uuid.uuid4(),
        pourcentage=2.5,
        intervalle_jours=1,
        repetitions=0,
    )


def test_sm2_sequence_bonnes_reponses_espace_les_intervalles():
    """Vérifie la montée progressive SM-2 : 1j -> 6j -> round(intervalle * EF)."""
    progression = _nouvelle_progression()
    t0 = datetime(2026, 4, 1, 10, 0, 0)

    # 1re bonne réponse -> 1 jour, EF 2.6
    appliquer_sm2(progression, True, t0)
    assert progression.repetitions == 1
    assert progression.intervalle_jours == 1
    assert progression.pourcentage == 2.6
    assert progression.prochaine_revision == t0 + timedelta(days=1)

    # 2e bonne réponse -> 6 jours, EF 2.7
    appliquer_sm2(progression, True, t0)
    assert progression.repetitions == 2
    assert progression.intervalle_jours == 6
    assert progression.pourcentage == 2.7
    assert progression.prochaine_revision == t0 + timedelta(days=6)

    # 3e bonne réponse -> round(6 * 2.7) = 16 jours, EF 2.8
    appliquer_sm2(progression, True, t0)
    assert progression.repetitions == 3
    assert progression.intervalle_jours == 16
    assert progression.pourcentage == 2.8
    assert progression.prochaine_revision == t0 + timedelta(days=16)


def test_sm2_plafonne_facteur_facilite_a_3():
    """Vérifie que le facteur de facilité ne dépasse jamais 3.0."""
    progression = _nouvelle_progression()
    progression.pourcentage = 2.95
    t0 = datetime(2026, 4, 1, 10, 0, 0)

    appliquer_sm2(progression, True, t0)
    assert progression.pourcentage == 3.0

    appliquer_sm2(progression, True, t0)
    assert progression.pourcentage == 3.0


def test_sm2_erreur_reinitialise_serie_et_respecte_plancher_1_3():
    """Vérifie qu'une erreur remet repetitions à 0, intervalle à 1j et bloque EF >= 1.3."""
    progression = _nouvelle_progression()
    progression.repetitions = 4
    progression.intervalle_jours = 30
    progression.pourcentage = 1.4
    t0 = datetime(2026, 4, 1, 10, 0, 0)

    appliquer_sm2(progression, False, t0)
    assert progression.repetitions == 0
    assert progression.intervalle_jours == 1
    assert progression.pourcentage == 1.3
    assert progression.prochaine_revision == t0 + timedelta(days=1)

    # Une seconde erreur ne doit pas faire descendre sous 1.3
    appliquer_sm2(progression, False, t0)
    assert progression.pourcentage == 1.3