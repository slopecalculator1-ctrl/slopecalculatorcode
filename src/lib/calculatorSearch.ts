/**
 * calculatorSearch.ts — wires one CalculatorSearch box to its target
 * container. Items carry data-search-item + data-search-text; groups
 * carry data-search-group and are hidden when none of their items match.
 * Matching itself lives in search.ts so it stays unit-testable.
 */
import { queryWords } from './search.js';

export function initCalculatorSearch(root: HTMLElement): void {
	const input = root.querySelector<HTMLInputElement>('input[type="search"]');
	const status = root.querySelector<HTMLElement>('[data-search-status]');
	const noResults = root.querySelector<HTMLElement>('[data-search-no-results]');
	const clearButton = root.querySelector<HTMLButtonElement>('[data-search-clear]');
	const targetId = root.dataset.targetId;
	if (!input || !status || !noResults || !clearButton || !targetId) return;
	const target = document.getElementById(targetId);
	if (!target) return;

	const items = Array.from(target.querySelectorAll<HTMLElement>('[data-search-item]'));
	const groups = Array.from(target.querySelectorAll<HTMLElement>('[data-search-group]'));
	const total = items.length;
	const countTemplate =
		status.dataset.countTemplate ?? 'Showing {shown} of {total} calculators';
	const noResultsTemplate =
		noResults.dataset.noResultsTemplate ?? 'No calculators match "{query}".';

	const applyFilter = (): void => {
		const words = queryWords(input.value);
		let shown = 0;
		for (const item of items) {
			const haystack = (item.dataset.searchText ?? '').toLowerCase();
			const match = words.every((word) => haystack.includes(word));
			item.hidden = !match;
			if (match) shown += 1;
		}
		for (const group of groups) {
			const groupItems = Array.from(
				group.querySelectorAll<HTMLElement>('[data-search-item]'),
			);
			group.hidden =
				groupItems.length > 0 && groupItems.every((item) => item.hidden);
		}
		status.textContent = countTemplate
			.replace('{shown}', String(shown))
			.replace('{total}', String(total));
		noResults.hidden = shown !== 0;
		if (shown === 0) {
			noResults.textContent = noResultsTemplate.replace('{query}', input.value.trim());
		}
		clearButton.hidden = input.value === '';
	};

	input.addEventListener('input', applyFilter);
	clearButton.addEventListener('click', () => {
		input.value = '';
		applyFilter();
		input.focus();
	});
	applyFilter();
}
