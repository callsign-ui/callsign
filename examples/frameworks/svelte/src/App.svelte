<script lang="ts">
	const reviews = [
		{ id: 'navigation', title: 'Navigation', note: 'Spacing between the title and utility action.' },
		{ id: 'filters', title: 'Filter state', note: 'Selected state inside a repeated control group.' },
		{ id: 'results', title: 'Result card', note: 'Metadata alignment across generated records.' },
	];
</script>

<main class="review-app">
	<header class="review-header">
		<div><p>SVELTE · COMPONENT</p><h2>Interface review</h2></div>
		<span class="shortcut">SHIFT I · POINT · SAY</span>
	</header>
	<section class="review-grid">
		{#each reviews as review, index (review.id)}
			<article class="review-card" data-testid="review-card">
				<span>0{index + 1}</span>
				<h3>{review.title}</h3>
				<p>{review.note}</p>
				<button type="button">Open review</button>
			</article>
		{/each}
	</section>
	<p class="review-footer">THREE RENDERED CARDS · ONE AUTHORED CARD LOCATION</p>
</main>
