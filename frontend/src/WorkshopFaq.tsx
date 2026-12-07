import { useState } from 'react'

const categories = ['All topics', 'Parts & planning', 'Delivery & updates', 'Demo access'] as const
type Category = typeof categories[number]

const questions = [
  {
    category: 'Parts & planning', question: 'Why is RO-1042 flagged?',
    answer: 'The coolant pump in Bay 2 is reserved for RO-1041. RO-1042 needs another CP-210, so BayRelay shows alternative suppliers and their estimated arrival times.',
    action: { href: '#overview', text: 'See workshop shortages' },
  },
  {
    category: 'Parts & planning', question: 'How do I compare suppliers?',
    answer: 'Open Parts & Suppliers to compare the compatible part, delivery fee, estimated repair completion, and pickup impact. Use On-time options to keep quotes that meet the promised pickup.',
    action: { href: '#suppliers', text: 'Open Parts & Suppliers' },
  },
  {
    category: 'Parts & planning', question: 'Why might a routine job move?',
    answer: 'Recovery Studio finds a repair slot after the part arrives and receiving can finish. The proposed schedule can move a flexible routine booking to make room for the affected repair.',
    action: { href: '#recovery', text: 'Review the recovery schedule' },
  },
  {
    category: 'Parts & planning', question: 'How do I test a courier delay?',
    answer: 'In Recovery Studio, approve the West Branch plan first. Use Simulate courier delay to see the revised options, then compare the late West Branch forecast with East Branch and reapprove a recovery plan.',
    action: { href: '#recovery', text: 'Open Recovery Studio' },
  },
  {
    category: 'Delivery & updates', question: 'What does Mark delivery requested do?',
    answer: 'It records a request for the approved supplier in the demo. Contact the supplier before recording the request. You can then open Customer Updates to draft a message.',
    action: { href: '#approvals', text: 'Open Approvals' },
  },
  {
    category: 'Delivery & updates', question: 'How are AI drafts used?',
    answer: 'Parts & Suppliers can extract details from a supplier note for you to review. Customer Updates can generate an opening and add the approved repair estimate and pickup time. Review, edit, and copy the message into your customer channel.',
    action: { href: '#customer', text: 'Open Customer Updates' },
  },
  {
    category: 'Delivery & updates', question: 'Where do I see the impact on pickup?',
    answer: 'Activity compares the original or delayed option with the recommended or approved recovery. The timeline shows the approval, courier delay, and delivery request as they occur in the demo.',
    action: { href: '#activity', text: 'Open Activity' },
  },
  {
    category: 'Demo access', question: 'Which demo profile should I choose?',
    answer: 'The service advisor starts on Workshop Overview. The parts coordinator starts on Parts & Suppliers. Both profiles use the same demo workshop and you can change your start page in Settings.',
    action: { href: '#settings', text: 'Open Settings' },
  },
  {
    category: 'Demo access', question: 'Where are my settings and drafts saved?',
    answer: 'Workspace preferences are saved in this browser. A customer draft stays in the open workspace until you reload, sign out, or change the approved plan. Copy a reviewed draft if you need to keep it.',
    action: { href: '#settings', text: 'Review workspace preferences' },
  },
]

export default function WorkshopFaq() {
  const [category, setCategory] = useState<Category>('All topics')
  const [query, setQuery] = useState('')
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = questions.filter((item) =>
    (category === 'All topics' || item.category === category) &&
    terms.every((term) => [item.question, item.answer, item.category].join(' ').toLowerCase().includes(term)),
  )

  return (
    <main className="bay-content bay-access-page" id="bay-faq">
      <header className="bay-page-header">
        <div><h1>Frequently asked questions</h1><p>Find help with parts shortages, recovery plans, and the BayRelay demo.</p></div>
      </header>
      <section className="bay-panel bay-access-card bay-faq-card" aria-label="Browse questions">
        <label htmlFor="bay-faq-search">Search FAQs</label>
        <input id="bay-faq-search" type="search" placeholder="Try courier delay or customer updates" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="bay-faq-categories" role="group" aria-label="FAQ topics">
          {categories.map((item) => (
            <button key={item} className="bay-access-secondary" type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <p className="bay-faq-count" role="status">{matches.length} {matches.length === 1 ? 'answer' : 'answers'}</p>
        <div className="bay-faq-list">
          {matches.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
              <a href={item.action.href}>{item.action.text} <span aria-hidden="true">↗</span></a>
            </details>
          ))}
          {!matches.length && (
            <div className="bay-faq-empty">
              <p>No answers match your search and topic.</p>
              <button className="bay-access-secondary" type="button" onClick={() => { setQuery(''); setCategory('All topics') }}>Clear filters</button>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
