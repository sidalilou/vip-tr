---
name: booking-domain
description: Booking state machine and transportation domain guidance
---
# Booking domain
- Customer requests and confirmed bookings are distinct states.
- Validate pickup/destination, party, luggage, vehicle, IANA timezone and charter duration.
- Dispatch enters quote, confirms, cancels or completes; enforce transitions server-side.
- Require a recorded dispatch availability check before confirmation; do not imply an integrated fleet calendar exists.
- Surface notification failures explicitly; never claim silent email success.
