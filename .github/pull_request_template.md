## Summary

Describe what changed (build choice, CAD/STL revision, firmware, vision, BOM, or milestone progress) and why.

Related issue(s): #

## Checklist

- [ ] `progress.json` updated (if milestone status, percent, build log, parts, or access checklist changed) and valid JSON (`python3 -m json.tool progress.json`)
- [ ] `python3 scripts/sync_data.py --check` passed (run `python3 scripts/sync_data.py` first if `data/builds.json` or `progress.json` changed)
- [ ] Hardware safety verified before powering or moving servos:
  - External 5V-6V 10A PSU used with common GND to Arduino GND (NEVER Arduino 5V pin; V+ and VCC kept separate)
  - Physical >=10 A V+ cutoff switch off during wiring/upload
  - Unloaded single-joint endpoint & direction test completed before mounting horns or linkages
- [ ] Kasper bench test notes / repeatability observations included (if bench tested)
- [ ] Local validation checks pass (`cad/verify_stls.py`, `tests/test_firmware.cpp`, `--sim` vision scripts, `node --check`)

## Bench Notes / Photos / Measured Limits

- Measured supply voltage under load:
- Shoulder height / horn zero / soft limits verified:
- Observed motion / Kasper's notes:
