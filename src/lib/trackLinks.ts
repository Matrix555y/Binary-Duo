export function trackSearchLinks(artist: string, title = '') {
  const query = encodeURIComponent([artist.trim(), title.trim()].filter(Boolean).join(' '));
  return [
    { name: 'Яндекс Музыка', href: 'https://music.yandex.ru/search?text=' + query },
    { name: 'Spotify', href: 'https://open.spotify.com/search/' + query },
    { name: 'YouTube', href: 'https://www.youtube.com/results?search_query=' + query },
  ];
}
