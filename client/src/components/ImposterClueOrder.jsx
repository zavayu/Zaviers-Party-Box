export default function ImposterClueOrder({ names }) {
  if (!names.length) return null

  return (
    <div>
      <h3>Speaking order</h3>
      <ol className="imposter-speaking-order">
        {names.map((name, index) => <li key={index}>{name}</li>)}
      </ol>
    </div>
  )
}
