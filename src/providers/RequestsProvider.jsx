import { useCallback, useEffect, useRef, useState } from 'react'
import { RequestsContext } from '../context/RequestsContext.js'
import { dataSource, requestService } from '../services/requestService.js'
import { errorMessage } from '../services/ServiceError.js'

export default function RequestsProvider({ children }) {
  const [requests, setRequests] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isMutating, setIsMutating] = useState(false)
  // Л 10: акаунти майстрів для фільтра «Майстер»; null — ще не завантажено
  const [technicians, setTechnicians] = useState(null)
  const activeRead = useRef(null)
  const readVersion = useRef(0)
  const mutationLock = useRef(false)
  const mounted = useRef(false)


  const fetchSnapshot = useCallback(async () => {
    activeRead.current?.abort()
    const controller = new AbortController()
    activeRead.current = controller
    const version = ++readVersion.current
    const isCurrent = () => !controller.signal.aborted && version === readVersion.current

    try {
      const records = await requestService.getAll({ signal: controller.signal })
      return isCurrent() ? { records } : null
    } catch (cause) {
      return isCurrent() ? { error: errorMessage(cause) } : null
    }
  }, [])

  const applySnapshot = useCallback((result) => {
    if (result === null) return
    if (result.error === undefined) {
      setRequests(result.records)
      setStatus('success')
    } else {
      setError(result.error)
      setStatus('error')
    }
  }, [])

  
  const reload = useCallback(async () => {
    if (mutationLock.current) return
    setStatus('loading')
    setError('')
    applySnapshot(await fetchSnapshot())
  }, [fetchSnapshot, applySnapshot])


  useEffect(() => {
    const controller = new AbortController()
    requestService.getTechnicians({ signal: controller.signal })
      .then((list) => setTechnicians(list))
      .catch(() => {
        // Без списку фільтр усе одно має «Усі», «Мої» й «Без майстра»
        if (!controller.signal.aborted) setTechnicians([])
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    mounted.current = true
    fetchSnapshot().then(applySnapshot)
    return () => {
      mounted.current = false
      activeRead.current?.abort()
      readVersion.current += 1
    }
  }, [fetchSnapshot, applySnapshot])


  async function mutate(operation, apply, successMessage) {
    if (mutationLock.current || status !== 'success') {
      return { ok: false, message: 'Дочекайтеся завершення поточної операції.' }
    }
    mutationLock.current = true
    setIsMutating(true)
    setNotice('')

    activeRead.current?.abort()
    readVersion.current += 1

    try {
      const record = await operation()
      if (mounted.current) {
        setRequests((previous) => apply(previous, record))
        setNotice(successMessage(record))
      }
      return { ok: true, record }
    } catch (cause) {
      // Л 10: джерело повернуло актуальний запис разом із відмовою (CONFLICT) —
      // показуємо його, щоб було видно, хто вже взяв заявку
      if (cause?.record && mounted.current) {
        setRequests((previous) => previous.map((entry) => (
          entry.id === cause.record.id ? cause.record : entry
        )))
      }
      return {
        ok: false,
        message: errorMessage(cause),
        errors: cause?.errors,
        code: cause?.code,
      }
    } finally {
      mutationLock.current = false
      if (mounted.current) setIsMutating(false)
    }
  }

  function createRequest(input) {
    return mutate(
      () => requestService.create(input),
      (previous, record) => [
        ...previous.filter((entry) => entry.id !== record.id), record,
      ],
      (record) => `Заявку ${record.id} створено.`,
    )
  }

  // Л 5: зміна лише статусу; запис у знімку замінюється повною відповіддю сервісу
  // Л 9: message — пояснення клієнту, зберігається тим самим запитом
  function updateRequestStatus(id, status, message = '') {
    return mutate(
      () => requestService.updateStatus(id, status, message),
      (previous, record) => previous.map((entry) => (
        entry.id === id ? record : entry
      )),
      () => 'Статус заявки оновлено',
    )
  }

  // Л 10: «Взяти в роботу» — відповідальний майстер із сесії; статус не змінюється
  function assignRequest(id) {
    return mutate(
      () => requestService.assign(id),
      (previous, record) => previous.map((entry) => (
        entry.id === id ? record : entry
      )),
      (record) => `Заявку ${record.id} взято в роботу.`,
    )
  }

  function updateRequest(id, input) {
    return mutate(
      () => requestService.update(id, input),
      (previous, record) => previous.map((entry) => (
        entry.id === id ? record : entry
      )),
      () => `Зміни заявки ${id} збережено.`,
    )
  }

  function deleteRequest(id) {
    return mutate(
      () => requestService.delete(id),
      (previous) => previous.filter((entry) => entry.id !== id),
      () => `Заявку ${id} видалено.`,
    )
  }

  const value = {
    requests,
    status,
    error,
    reload,
    isMutating,
    dataSource,
    createRequest,
    updateRequest,
    updateRequestStatus,
    assignRequest,
    technicians,
    deleteRequest,
    notice,
    dismissNotice: () => setNotice(''),
  }

  return (
    <RequestsContext.Provider value={value}>
      {children}
    </RequestsContext.Provider>
  )
}
