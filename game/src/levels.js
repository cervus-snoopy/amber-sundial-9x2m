// The five gardens of the Sundial Garden, one per season plus the finale.
// Each carries its own palette: hedge greens, path stone, flower colours and
// the tree that decorates its corners. Later gardens lock the golden gate
// behind a brass key and add patrolling hedge-keepers.
export const LEVELS = [
  {
    id: 1, name: 'Tulip Court', season: 'Spring', cols: 17, rows: 9, seeds: 5,
    needsKey: false, keepers: 0, braid: 0.3, parSeconds: 45,
    theme: {
      hedge: '#2e7d32', hedgeLight: '#57a75a', hedgeDark: '#1b4d22', hedgeShadow: 'rgba(20,60,25,0.35)',
      path: '#f3e5c3', pathEdge: '#e2cf9f', lawn: '#a8d98a', flowers: ['#ff5d8f', '#ffd166', '#ff8fa3', '#ffffff'],
      tree: '#7ac74f', treeDark: '#4e9a3d', accent: '#ff5d8f', sky: '#bfe8ff',
    },
    blurb: 'Tulips in full stripe. Learn the hedges, race the sundial.',
  },
  {
    id: 2, name: 'Rose Walk', season: 'Summer', cols: 21, rows: 11, seeds: 7,
    needsKey: false, keepers: 1, braid: 0.24, parSeconds: 70,
    theme: {
      hedge: '#256b2e', hedgeLight: '#4c9a52', hedgeDark: '#143d1b', hedgeShadow: 'rgba(15,55,20,0.38)',
      path: '#f6e7c8', pathEdge: '#e6d0a0', lawn: '#93cf74', flowers: ['#e63946', '#ff8fa3', '#ffd166', '#fff1f2'],
      tree: '#5dbb63', treeDark: '#357a3e', accent: '#e63946', sky: '#aee3ff',
    },
    blurb: 'Roses, one hedge-keeper on patrol, and a fountain to circle.',
  },
  {
    id: 3, name: 'Maple Hollow', season: 'Autumn', cols: 23, rows: 11, seeds: 8,
    needsKey: true, keepers: 1, braid: 0.2, parSeconds: 95,
    theme: {
      hedge: '#4a6b23', hedgeLight: '#7d9b3a', hedgeDark: '#2c4212', hedgeShadow: 'rgba(50,45,10,0.38)',
      path: '#f1dfba', pathEdge: '#dec491', lawn: '#c9c46a', flowers: ['#f4842c', '#e63946', '#ffd166', '#c7512c'],
      tree: '#e8833a', treeDark: '#b85c1e', accent: '#f4842c', sky: '#ffe3b3',
    },
    blurb: 'The golden gate is locked. Find the brass key among the maples.',
  },
  {
    id: 4, name: 'Pine Terrace', season: 'Winter', cols: 25, rows: 13, seeds: 9,
    needsKey: true, keepers: 2, braid: 0.18, parSeconds: 120,
    theme: {
      hedge: '#1f5c46', hedgeLight: '#3d8a6a', hedgeDark: '#0f3527', hedgeShadow: 'rgba(20,50,60,0.35)',
      path: '#eef3f6', pathEdge: '#cfdde6', lawn: '#dceef5', flowers: ['#ffffff', '#ffd166', '#ff8fa3', '#aee3ff'],
      tree: '#2a7a5c', treeDark: '#17503c', accent: '#3d8a6a', sky: '#d8f0ff',
    },
    blurb: 'Snow on the pines, two keepers, and a key in the cold.',
  },
  {
    id: 5, name: 'The Grand Sundial', season: 'Finale', cols: 29, rows: 13, seeds: 12,
    needsKey: true, keepers: 2, braid: 0.16, parSeconds: 150,
    theme: {
      hedge: '#1e6b34', hedgeLight: '#46a35c', hedgeDark: '#0f4020', hedgeShadow: 'rgba(10,50,20,0.4)',
      path: '#f7ead0', pathEdge: '#e8d2a2', lawn: '#8fd07a', flowers: ['#ffd166', '#ff5d8f', '#e63946', '#ffffff', '#b388ff'],
      tree: '#66bb4a', treeDark: '#3c8a34', accent: '#e8a812', sky: '#b8e6ff',
    },
    blurb: 'Every season at once around the great sundial. Finish in gold.',
  },
];

export function levelSeed(levelId, difficultyId) {
  // One canonical garden per level+difficulty: fair best-times, stable maps.
  return 1000 * levelId + (difficultyId === 'stroll' ? 11 : difficultyId === 'grand' ? 77 : 42);
}
