import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { PrismaClient, Prisma } from '@prisma/client'
import { auditContext } from '../audit/audit-context'

const AUDIT_MODELS = new Set([
  'Siparis',
  'Irsaliye',
  'CariHesap',
  'IsEmri',
  'StokHareketFisi',
  'HizmetTalep',
  'Kullanici',
])

const OP_MAP: Record<string, string> = {
  create: 'OLUSTURDU',
  createMany: 'OLUSTURDU',
  update: 'GUNCELLEDİ',
  updateMany: 'GUNCELLEDİ',
  upsert: 'GUNCELLEDİ',
  delete: 'SİLDİ',
  deleteMany: 'SİLDİ',
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect()
    // @ts-ignore - Prisma $use middleware (v5 uyumlu)
    this.$use(async (params: any, next: any) => {
      // update/delete öncesi eski kaydı yakala (sonrası için)
      let eski: any = null
      try {
        if (
          AUDIT_MODELS.has(params.model) &&
          ['update', 'delete', 'upsert'].includes(params.action) &&
          params.args?.where
        ) {
          const delegate = (this as any)[params.model[0].toLowerCase() + params.model.slice(1)]
          if (delegate?.findUnique) {
            eski = await delegate.findUnique({ where: params.args.where })
          }
        }
      } catch {
        eski = null
      }
      const result = await next(params)
      try {
        if (!AUDIT_MODELS.has(params.model) || !OP_MAP[params.action]) return result
        if (params.model === 'AuditLog') return result
        const ctx = auditContext.getStore() || {}
        const data = params.args?.data
        const where = params.args?.where
        const kayitId = result?.id ?? where?.id ?? eski?.id ?? null
        const kayitNo =
          result?.siparisNo ||
          result?.irsaliyeNo ||
          result?.kod ||
          result?.isEmriNo ||
          result?.baslik ||
          eski?.siparisNo ||
          eski?.irsaliyeNo ||
          eski?.kod ||
          eski?.isEmriNo ||
          eski?.baslik ||
          null
        // değişen alanları eski vs yeni karşılaştırarak bul
        const yeni = result && typeof result === 'object' ? result : data && typeof data === 'object' ? data : {}
        const farklar: string[] = []
        const degerMetni = (v: any): string => {
          if (v == null) return 'boş'
          if (typeof v === 'object') {
            if ('connect' in v) {
              const c = v.connect
              if (c && typeof c === 'object') {
                const ilk = c.id ?? Object.values(c)[0]
                return `${ilk ?? '[nesne]'}`.slice(0, 50)
              }
              return `${c}`.slice(0, 50)
            }
            if ('disconnect' in v) return v.disconnect ? 'boş' : ''
            if ('set' in v) return `${v.set}`.slice(0, 50)
            try {
              return JSON.stringify(v).slice(0, 50)
            } catch {
              return '[nesne]'
            }
          }
          return String(v).slice(0, 50)
        }
        const modelAlanlari = Prisma.dmmf.datamodel.models.find((m) => m.name === params.model)?.fields ?? []
        const iliskiEtiketi = async (modelAdi: string | undefined, id: any): Promise<string> => {
          if (id == null) return 'boş'
          if (!modelAdi) return `${id}`.slice(0, 50)
          try {
            const delegate = (this as any)[modelAdi[0].toLowerCase() + modelAdi.slice(1)]
            if (delegate?.findUnique) {
              const kayit = await delegate.findUnique({ where: { id }, select: { kod: true, ad: true } })
              if (kayit) {
                const parcalar = [kayit.kod, kayit.ad].filter((p) => p != null && String(p) !== '')
                if (parcalar.length > 0) return parcalar.join(' - ').slice(0, 50)
              }
            }
          } catch {
            // hedef modelde kod/ad yoksa id'ye düş
          }
          return `${id}`.slice(0, 50)
        }
        if (eski && yeni) {
          for (const key of Object.keys(data && typeof data === 'object' ? data : yeni)) {
            if (['updatedAt', 'guncellemeTarihi'].includes(key)) continue
            const veriDegeri = (data as any)?.[key]
            const iliskiYazimi =
              veriDegeri && typeof veriDegeri === 'object' && ('connect' in veriDegeri || 'disconnect' in veriDegeri)
            if (iliskiYazimi) {
              const alan = modelAlanlari.find((f) => f.name === key)
              const fk = alan?.relationFromFields?.[0]
              const eHam = fk ? eski?.[fk] : eski[key]
              const yHam = 'disconnect' in veriDegeri
                ? null
                : fk
                  ? ((yeni as any)?.[fk] ?? (veriDegeri.connect as any)?.id ?? null)
                  : ((veriDegeri.connect as any)?.id ?? null)
              const es = await iliskiEtiketi(alan?.type, eHam)
              const ys = await iliskiEtiketi(alan?.type, yHam)
              if (es !== ys) farklar.push(`${key}: ${es} → ${ys}`)
              continue
            }
            const e = eski[key]
            const y = (yeni as any)[key] ?? (data as any)?.[key]
            const es = degerMetni(e)
            const ys = degerMetni(y)
            if (es !== ys) farklar.push(`${key}: ${es} → ${ys}`)
          }
        }
        const islem = OP_MAP[params.action]
        const ozet =
          farklar.length > 0
            ? `${params.model} ${islem}${kayitNo ? ` (${kayitNo})` : ''} — ${farklar.slice(0, 5).join(', ')}`
            : `${params.model} ${islem}${kayitNo ? ` (${kayitNo})` : ''}`
        await (this as any).auditLog.create({
          data: {
            kullaniciId: ctx.kullaniciId ?? null,
            kullaniciAd: ctx.kullaniciAd ?? null,
            ip: ctx.ip ?? null,
            islem,
            tablo: params.model,
            kayitId: typeof kayitId === 'number' ? kayitId : null,
            kayitNo: kayitNo ? String(kayitNo) : null,
            ozet,
            degisenAlanlar: farklar.length > 0 ? JSON.stringify(farklar).slice(0, 4000) : data ? JSON.stringify(Object.keys(data)).slice(0, 4000) : null,
            eskiVeri: eski ? JSON.stringify(eski).slice(0, 4000) : null,
            yeniVeri: (result ?? data) ? JSON.stringify(result ?? data).slice(0, 4000) : null,
          },
        })
      } catch {
        // audit yazımı asla işi patlatmaz
      }
      return result
    })
  }

  async onModuleDestroy() {
    await this.$disconnect()
  }
}
