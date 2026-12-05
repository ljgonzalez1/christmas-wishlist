import { describe, expect, it } from 'vitest'
import { buildCameraAttempts, openCameraStream, type CameraDevices } from '../../app/utils/media/camera-stream'

function buildFailure(name: string): DOMException {
  return new DOMException(name, name)
}

/** A fake camera API: answers each getUserMedia call with the next outcome. */
function createDevices(outcomes: (string | 'ok')[], cameraIds: string[] = []): CameraDevices & { calls: MediaStreamConstraints[] } {
  const calls: MediaStreamConstraints[] = []
  const listFakeCameras = async (): Promise<MediaDeviceInfo[]> => cameraIds.map(deviceId => ({ kind: 'videoinput', deviceId, label: deviceId, groupId: '' }) as MediaDeviceInfo)
  return {
    calls,
    async getUserMedia(constraints) {
      calls.push(constraints)
      const outcome = outcomes.shift() ?? 'NotFoundError'
      if (outcome === 'ok') return { id: `stream-${calls.length}` } as unknown as MediaStream
      throw buildFailure(outcome)
    },
    enumerateDevices: listFakeCameras,
  }
}

const REQUEST = { facing: 'user' as const, idealWidth: 1280, idealHeight: 720 }

describe('camera opening chain', () => {
  it('asks for the chosen camera first, then the facing with and without a size, then any camera', () => {
    const attempts = buildCameraAttempts({ ...REQUEST, deviceId: 'cam-2' })
    expect(attempts[0]).toMatchObject({ deviceId: { exact: 'cam-2' } })
    expect(attempts.at(-1)).toEqual({})
  })

  it('relaxes the constraints when a driver refuses them', async () => {
    const devices = createDevices(['OverconstrainedError', 'OverconstrainedError', 'ok'])
    await openCameraStream(REQUEST, devices)
    expect(devices.calls).toHaveLength(3)
    expect(devices.calls[2]).toEqual({ video: true, audio: false })
  })

  it('waits and retries once when the camera is busy', async () => {
    const devices = createDevices(['NotReadableError', 'ok'])
    await openCameraStream(REQUEST, devices)
    expect(devices.calls).toHaveLength(2)
    expect(devices.calls[0]).toEqual(devices.calls[1])
  })

  it('tries every listed camera before giving up', async () => {
    const devices = createDevices(['NotReadableError', 'NotReadableError', 'NotFoundError', 'NotFoundError', 'NotReadableError', 'NotReadableError', 'ok'], ['virtual', 'usb'])
    await openCameraStream(REQUEST, devices)
    expect(devices.calls.at(-1)).toMatchObject({ video: { deviceId: { exact: 'usb' } } })
  })

  it('stops at once when the permission is refused', async () => {
    const devices = createDevices(['NotAllowedError', 'ok'])
    await expect(openCameraStream(REQUEST, devices)).rejects.toMatchObject({ name: 'NotAllowedError' })
    expect(devices.calls).toHaveLength(1)
  })
})
