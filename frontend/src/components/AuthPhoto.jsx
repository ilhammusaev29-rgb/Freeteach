/** Фото рядом с формой входа и регистрации — напоминание, зачем аккаунт: заметки и сохранённый код */
export default function AuthPhoto() {
  return (
    <figure className="relative hidden h-[560px] overflow-hidden rounded-[20px] border border-slate-800 lg:block">
      <img src="/photos/step-notes.jpg" alt="" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <figcaption className="absolute inset-x-8 bottom-8 max-w-sm text-[#f5f5f7]">
        <div className="text-xl font-semibold tracking-[-0.02em]">Заметки к урокам в одном месте</div>
        <p className="mt-2 text-sm leading-relaxed text-white/70">Сохраняйте в профиль мысли по урокам и код прямо из редактора.</p>
      </figcaption>
    </figure>
  )
}
