# Ukur kekar pakai sensor HP (design, short)

**Why.** Field joint orientations are measured with a manual compass and written on paper or phone, then retyped. Goal: record dip direction/dip straight from the phone sensors, one tap per plane, into the existing station.

**Approaches.** (1) Web, full-screen tap button: works in the current PWA, offline, no install. (2) Native Android wrapper to catch the volume button: needs an APK, no iPhone. (3) Auto-record when still. User picked (1); calibration against a manual compass.

**Design.**
- Station page (Input data) gets "Ukur pakai sensor" -> `#/st/<id>/ukur`, full screen.
- Live big reading in the session's orientation format. Phone back laid on the plane.
- Tap anywhere = record. Uses the mean of the last ~1 s; if spread > 1.5° the tap is refused with "Tahan HP diam". Record = `addJoint` with dipDir, dip, `src:'sensor'`; vibrate + beep; last 3 shown with "Batal" (removes that joint).
- Screen Wake Lock while on the page; message if unsupported.
- Calibration in Pengaturan: live sensor reading + manual compass dip dir/dip -> offsets (dip dir wrapped ±180, dip) stored in localStorage (per device). Applied to live and recorded values. Clear button.
- Source column `sumber_orientasi` (sensor HP / manual) in export; a manual edit of a sensor joint's orientation sets `src:'manual'`.
- Math: W3C R = Rz(α)Rx(β)Ry(γ); screen normal n = (cα sγ + sα sβ cγ, sα sγ − cα sβ cγ, cβ cγ) in (E, N, Up); flip to upward; dip = acos(nz), dip dir = atan2(nE, nN). Android: `deviceorientationabsolute`; iOS: `webkitCompassHeading` (+ permission request).
- Offline: sensors are local, no GPS or network.

**Non-goals.** Volume button, auto-record, copying joint conditions, GPS.
