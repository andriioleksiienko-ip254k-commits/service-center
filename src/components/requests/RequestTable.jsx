import { Link } from 'react-router'
import AppButton from '../ui/AppButton.jsx'
import { servicesOfRequest } from '../../domain/requestServices.js'
import StatusBadge from './StatusBadge.jsx'
import ChatButton from '../chat/ChatButton.jsx'

// Таблиця вже відібраних і впорядкованих заявок (подання рядків із RequestsPage Л 2.2).
// onDelete отримує конкретний запис; операція видаляє його за стабільним id.
// disabled (Л 3.2): блокує видалення, поки триває будь-яка операція запису.
export default function RequestTable({ requests, items, onDelete, disabled = false }) {
  return (
    <div className="table-scroll">
      <table className="requests-table">
        <caption>Заявки клієнтів: одна заявка — один рядок</caption>
        <thead>
          <tr>
            <th scope="col">Номер</th>
            <th scope="col">Статус</th>
            <th scope="col">Послуги</th>
            <th scope="col">Майстер</th>
            <th scope="col">Пристрій</th>
            <th scope="col">Несправність</th>
            <th scope="col" className="cell-number">Макс. вартість, грн</th>
            <th scope="col">Оцінка</th>
            <th scope="col">Дії</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => {
            const requestServices = servicesOfRequest(request, items)
            const path = `/requests/${encodeURIComponent(request.id)}`

            return (
              <tr key={request.id}>
                <td><code>{request.id}</code></td>
                <td><StatusBadge status={request.status} /></td>
                <td>
                  <ul className="cell-services">
                    {requestServices.map((entry) => (
                      <li key={entry.id} className={entry.item ? '' : 'missing-service'}>
                        {entry.name}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="cell-technician">
                  {request.technicianName
                    ? <>Майстер: {request.technicianName}</>
                    : <span className="technician-none">Без майстра</span>}
                </td>
                <td>{[request.deviceType, request.brand, request.model].filter(Boolean).join(' ')}</td>
                <td className="cell-problem">{request.problem}</td>
                <td className="cell-number">{request.maxCost}</td>
                <td className="cell-rating">
                  {request.review
                    ? <span className="rating-cell">★ {request.review.rating} із 5</span>
                    : <span className="rating-none">Без оцінки</span>}
                </td>
                <td>
                  <div className="table-actions">
                    <ChatButton requestId={request.id} />
                    <Link to={path}>Переглянути<span className="visually-hidden"> {request.id}</span></Link>
                    <Link to={`${path}/edit`}>Редагувати<span className="visually-hidden"> {request.id}</span></Link>
                    <AppButton variant="danger" onClick={() => onDelete(request)} disabled={disabled}>
                      Видалити<span className="visually-hidden"> {request.id}</span>
                    </AppButton>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
