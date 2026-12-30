import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ClimateTelemetryPayloadSchema,
  DoorStockEventPayloadSchema,
  MQTT_TOPIC_PATTERNS,
} from '@kakao-nexus/contracts';
import { VIRTUAL_DEVICES, findDeviceSpec, getDeviceTopics } from '../src/devices.js';
import { buildClimatePayload, buildDoorPayload, buildHopperPayload } from '../src/payloads.js';

describe('IoT Simulators Contracts & Topics', () => {
  it('defines all 6 seeded virtual devices with valid MQTT 5.0 topic patterns', () => {
    assert.equal(VIRTUAL_DEVICES.length, 6);
    for (const dev of VIRTUAL_DEVICES) {
      const topics = getDeviceTopics(dev);
      assert.match(topics.status, MQTT_TOPIC_PATTERNS.STATUS_REGEX);
      assert.match(topics.cmd, MQTT_TOPIC_PATTERNS.CMD_REGEX);
      if (dev.category === 'climate') {
        assert.match(topics.data, MQTT_TOPIC_PATTERNS.CLIMATE_TELEMETRY_REGEX);
      } else {
        assert.match(topics.data, MQTT_TOPIC_PATTERNS.DOOR_STOCK_EVENT_REGEX);
      }
    }
  });

  it('produces strict Zod-valid payloads for climate, door, and hopper sensors', () => {
    const env01 = buildClimatePayload(findDeviceSpec('env-01'));
    assert.equal(ClimateTelemetryPayloadSchema.safeParse(env01).success, true);

    const door01 = buildDoorPayload(findDeviceSpec('door-01'), 'DOOR_OPEN', 135);
    assert.equal(DoorStockEventPayloadSchema.safeParse(door01).success, true);

    const stock01 = buildHopperPayload(findDeviceSpec('stock-01'), 15.2);
    assert.equal(DoorStockEventPayloadSchema.safeParse(stock01).success, true);
  });
});
