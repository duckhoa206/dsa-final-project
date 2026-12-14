const messages = {
  INVALID_INPUT: 'Chọn khu và nhập mã khách.',
  UNKNOWN_SECTION: 'Khu này không còn trong sơ đồ. Hãy tải lại sơ đồ.',
  CUSTOMER_ACTIVE: 'Mã khách này đã có lượt đặt vé.',
  SECTION_FULL: 'Khu này đã hết vé. Hãy chọn khu khác.',
}

function readOutcome(body) {
  if (!body.ok) {
    throw new Error(messages[body.code] ?? 'Hệ thống đặt vé đang gặp lỗi. Hãy thử lại.')
  }
  return body.value
}

async function request(path, options) {
  let response
  let body
  try {
    response = await fetch(`/api${path}`, options)
    body = await response.json()
  } catch {
    throw new Error('Không kết nối được máy chủ đặt vé. Hãy thử lại.')
  }
  if (!body || typeof body.ok !== 'boolean' || (!response.ok && body.ok)) {
    throw new Error('Máy chủ trả về dữ liệu không hợp lệ. Hãy thử lại.')
  }
  return readOutcome(body)
}

export const liveTickets = {
  listSections: () => request('/sections'),
  createHold: (sectionId, customerId) => request('/holds', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ section_id: sectionId, customer_id: customerId }),
  }),
}

export function createMockTickets(fixture) {
  const model = structuredClone(fixture.sections)
  const customers = new Set()
  let nextId = fixture.first_hold.value.hold_id

  return {
    async listSections() {
      return readOutcome(structuredClone(model))
    },
    async createHold(sectionId, customerId) {
      sectionId = sectionId.trim()
      customerId = customerId.trim()
      const section = model.value.sections.find((entry) => entry.section_id === sectionId)

      if (!sectionId || !customerId) return readOutcome(fixture.errors.INVALID_INPUT)
      if (!section) return readOutcome(fixture.errors.UNKNOWN_SECTION)
      if (customers.has(customerId)) return readOutcome(fixture.errors.CUSTOMER_ACTIVE)
      if (!section.available) return readOutcome(fixture.errors.SECTION_FULL)

      section.available -= 1
      customers.add(customerId)
      return readOutcome({
        ...fixture.first_hold,
        value: {
          ...fixture.first_hold.value,
          hold_id: nextId++,
          section_id: sectionId,
          customer_id: customerId,
        },
      })
    },
  }
}
