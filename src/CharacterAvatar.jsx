const AVATAR_SIZE = { xs: 'w-9 h-9', sm: 'w-11 h-11', md: 'w-14 h-14', lg: 'w-20 h-20' };
export default function CharacterAvatar({ character, size = 'md', rounded = 'rounded-2xl' }) {
  if (!character) return null;
  return (
    <img
      src={`./avatars/${character.id}.png`}
      alt={character.name}
      loading="lazy"
      className={`shrink-0 object-cover bg-slate-800 border-2 ${character.rarity === 5 ? 'border-amber-400/70' : 'border-purple-400/60'} ${rounded} ${AVATAR_SIZE[size]}`}
    />
  );
}
