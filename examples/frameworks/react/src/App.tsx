const reviews = [
	{ id: 'navigation', title: 'Navigation', note: 'Spacing between the title and utility action.' },
	{ id: 'filters', title: 'Filter state', note: 'Selected state inside a repeated control group.' },
	{ id: 'results', title: 'Result card', note: 'Metadata alignment across generated records.' },
];

export function App() {
	return (
		<main className="review-app">
			<header className="review-header">
				<div><p>REACT · TSX</p><h2>Interface review</h2></div>
				<span className="shortcut">SHIFT I · POINT · SAY</span>
			</header>
			<section className="review-grid">
				{reviews.map((review, index) => (
					<article className="review-card" data-testid="review-card" key={review.id}>
						<span>0{index + 1}</span>
						<h3>{review.title}</h3>
						<p>{review.note}</p>
						<button type="button">Open review</button>
					</article>
				))}
			</section>
			<p className="review-footer">THREE RENDERED CARDS · ONE AUTHORED CARD LOCATION</p>
		</main>
	);
}
