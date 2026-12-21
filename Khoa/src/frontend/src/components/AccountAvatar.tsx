import avatar from '@/assets/hcmute-avatar-round.png'

export function AccountAvatar() {
  return (
    <span className="account-avatar" aria-hidden="true">
      <img src={avatar} alt="" width={32} height={32} draggable={false} />
    </span>
  )
}
