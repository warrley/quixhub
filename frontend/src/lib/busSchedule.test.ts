import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BUS_TRIPS, formatCountdown, getNextBusTrip, isTripActiveOnWeekday } from './busSchedule';

describe('busSchedule', () => {
  it('contains all 14 official trips', () => {
    assert.equal(BUS_TRIPS.length, 14);
    assert.equal(BUS_TRIPS[0].rodoviariaDeparture, '07:15');
    assert.equal(BUS_TRIPS[13].campusDeparture, '20:15');
    assert.equal(BUS_TRIPS[13].monToThuOnly, true);
  });

  it('highlights the next trip on a weekday with countdown', () => {
    // Tuesday (2) at 15:40 -> next rodoviária departure is trip 10 (16:00, em 20 min)
    const next = getNextBusTrip('rodoviaria-campus', { weekday: 2, minutesSinceMidnight: 15 * 60 + 40 });
    assert.equal(next.isToday, true);
    assert.equal(next.trip.tripNumber, 10);
    assert.equal(next.minutesUntil, 20);
    assert.equal(formatCountdown(next.minutesUntil!), 'em 20 min');
  });

  it('excludes trip 14 on Fridays', () => {
    const trip14 = BUS_TRIPS[13];
    assert.equal(isTripActiveOnWeekday(trip14, 4), true); // Thursday
    assert.equal(isTripActiveOnWeekday(trip14, 5), false); // Friday

    // Friday at 19:00 -> trip 13 (18:35) already left and trip 14 is Mon-Thu only -> rolls over to Monday
    const next = getNextBusTrip('rodoviaria-campus', { weekday: 5, minutesSinceMidnight: 19 * 60 });
    assert.equal(next.isToday, false);
    assert.equal(next.trip.tripNumber, 1);
    assert.equal(next.dayLabel, 'Segunda-feira');
  });

  it('rolls over to Monday on weekends', () => {
    const sat = getNextBusTrip('campus-rodoviaria', { weekday: 6, minutesSinceMidnight: 10 * 60 });
    assert.equal(sat.isToday, false);
    assert.equal(sat.trip.tripNumber, 1);
    assert.equal(sat.dayLabel, 'Segunda-feira');
  });
});
