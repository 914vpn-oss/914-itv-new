// Service-to-panel mapping confirmed by the owner.
export const panels = [
  { id: 'redteam', name: 'RedTeam', service: 'Darkside6lueTv', aliases: ['Darkside 6lue tv'], url: 'https://redteam.nexus/users.php', detail: 'Matched Darkside expiration dates sync daily. Load accounts or sync now below.' },
  { id: 'kytv', name: 'KYTV', service: 'Dragonfly 6lue tv', aliases: [], url: 'https://kytv.xyz/HckqYJZU/login?referrer=lines%3Forder%3D0%26dir%3Ddesc', detail: 'Dragonfly API key option confirmed. Provider API documentation still needed.' },
  { id: 'bestpanel', name: 'BestPanel', service: 'Toothless tv2', aliases: ['Toothless tv'], url: 'https://bestpanel.xyz/login', detail: 'Matched Toothless expiration dates sync daily. Load accounts or sync now below.' },
] as const;

export function panelForService(service: string | null | undefined) {
  const normalized = service?.trim().toLowerCase();
  return panels.find(panel => [panel.service, ...panel.aliases].some(name => name.toLowerCase() === normalized));
}
