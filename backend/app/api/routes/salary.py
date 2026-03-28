from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_current_user
from app.models.user import UserProfile
from app.services.ctc_calculator import calculate_inhand

router = APIRouter(prefix="/salary", tags=["salary"])


@router.get("/ctc-breakup")
async def ctc_breakup(
    ctc: float = Query(..., gt=0, le=500, description="CTC in LPA"),
    city: str = Query(..., min_length=1, description="City name (e.g., Bangalore, Mumbai)"),
    regime: str = Query("new", description="Tax regime: 'new' or 'old'"),
    _user: UserProfile = Depends(get_current_user),
):
    """
    Calculate CTC-to-in-hand salary breakup.

    Input: CTC in LPA, city, tax regime.
    Output: monthly in-hand, full breakup (basic, HRA, PF, gratuity, tax).
    """
    if regime not in ("new", "old"):
        raise HTTPException(status_code=400, detail="regime must be 'new' or 'old'")

    return calculate_inhand(ctc, city, regime)
