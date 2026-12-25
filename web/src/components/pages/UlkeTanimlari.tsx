'use client'

import { Input, Button, Table, Tag, Switch, Spin, Modal, App } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useState, useEffect, useRef } from 'react'
import { ulkeApi, type Ulke } from '@/lib/ulke-api'

interface Row {
  key: string
  id: number
  kod: string
  ad: string
  dili: string
  telefonKodu: string
  abUyesi: boolean
  kullanimda: boolean
}

export default function UlkeTanimlari() {
  const { message, modal } = App.useApp()
  const [data, setData] = useState<Row[]>([])
  const [arama, setArama] = useState('')
  const [loading, setLoading] = useState(false)

  const [modalVisible, setModalVisible] = useState(false)
  const [currentRow, setCurrentRow] = useState<Row | null>(null)
  const [kod, setKod] = useState('')
  const [ad, setAd] = useState('')
  const [dili, setDili] = useState('')
  const [telefonKodu, setTelefonKodu] = useState('')
  const [abUyesi, setAbUyesi] = useState(false)
  const [kullanimda, setKullanimda] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const list = await ulkeApi.list()
      setData(
        list.map((d: Ulke) => ({
          key: String(d.id),
          id: d.id,
          kod: d.kod,
          ad: d.ad,
          dili: d.dili ?? '',
          telefonKodu: d.telefonKodu ?? '',
          abUyesi: d.abUyesi,
          kullanimda: d.kullanimda,
        })),
      )
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const openModal = (row?: Row) => {
    setModalVisible(true)
    if (row) {
      setCurrentRow(row)
      setKod(row.kod)
      setAd(row.ad)
      setDili(row.dili)
      setTelefonKodu(row.telefonKodu)
      setAbUyesi(row.abUyesi)
      setKullanimda(row.kullanimda)
    } else {
      setCurrentRow(null)
      setKod('')
      setAd('')
      setDili('')
      setTelefonKodu('')
      setAbUyesi(false)
      setKullanimda(true)
    }
  }

  const closeModal = () => {
    setModalVisible(false)
    setCurrentRow(null)
    setKod('')
    setAd('')
    setDili('')
    setTelefonKodu('')
    setAbUyesi(false)
    setKullanimda(true)
  }

  const handleKaydet = async () => {
    const temizKod = kod.trim().toUpperCase()
    const temizAd = ad.trim()
    if (!temizKod) {
      message.warning('Ülke kodu giriniz')
      return
    }
    if (!temizAd) {
      message.warning('Ülke adı giriniz')
      return
    }
    setLoading(true)
    try {
      const govde = {
        kod: temizKod,
        ad: temizAd,
        dili: dili.trim() || null,
        telefonKodu: telefonKodu.trim() || null,
        abUyesi,
        kullanimda,
      }
      if (currentRow) {
        await ulkeApi.update(currentRow.id, govde)
        message.success('Ülke tanımı güncellendi')
      } else {
        await ulkeApi.create(govde)
        message.success('Ülke tanımı eklendi')
      }
      await load()
      closeModal()
    } catch (err: unknown) {
      message.error('Hata: ' + ((err as Error)?.message ?? String(err)))
    } finally {
      setLoading(false)
    }
  }

  const handleSil = (row: Row) => {
    modal.confirm({
      title: 'Ülke Tanımı Sil',
      content: `"${row.kod} - ${row.ad}" ülkesini silmek istediğinize emin misiniz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await ulkeApi.remove(row.id)
          message.success('Ülke tanımı silindi')
          await load()
        } catch (err: unknown) {
          message.error('Silinirken hata: ' + ((err as Error)?.message ?? String(err)))
        }
      },
    })
  }

  const lastClick = useRef<number>(0)
  const handleRowClick = (id: number) => {
    const now = Date.now()
    if (now - lastClick.current < 300) {
      const row = data.find((r) => r.id === id)
      if (row) openModal(row)
      lastClick.current = 0
    } else {
      lastClick.current = now
    }
  }

  const columns: ColumnsType<Row> = [
    {
      title: 'Ülke Kodu',
      dataIndex: 'kod',
      key: 'kod',
      width: 100,
      render: (text: string) => <span className="!text-[11px] !font-semibold !text-gray-600">{text}</span>,
    },
    {
      title: 'Ülke Adı',
      dataIndex: 'ad',
      key: 'ad',
      render: (text: string, row) => (
        <span className="!text-[11px] !font-medium !text-[#f57c00]" onDoubleClick={() => openModal(row)}>
          {text}
        </span>
      ),
    },
    {
      title: 'Dili',
      dataIndex: 'dili',
      key: 'dili',
      width: 140,
      render: (text: string) => <span className="!text-[11px] !text-gray-600">{text || '-'}</span>,
    },
    {
      title: 'Kodu',
      dataIndex: 'telefonKodu',
      key: 'telefonKodu',
      width: 90,
      render: (text: string) => <span className="!text-[11px] !text-gray-600">{text || '-'}</span>,
    },
    {
      title: 'AB Üyesi',
      dataIndex: 'abUyesi',
      key: 'abUyesi',
      width: 90,
      render: (val: boolean) => (
        <Tag color={val ? 'blue' : 'default'} className="!text-[10px]">
          {val ? 'Evet' : 'Hayır'}
        </Tag>
      ),
    },
    {
      title: 'Durum',
      dataIndex: 'kullanimda',
      key: 'kullanimda',
      width: 90,
      render: (val: boolean) => (
        <Tag color={val ? 'green' : 'default'} className="!text-[10px]">
          {val ? 'Aktif' : 'Pasif'}
        </Tag>
      ),
    },
    {
      title: 'İşlem',
      key: 'islem',
      width: 70,
      align: 'center',
      render: (_, row) => (
        <Button
          type="text"
          size="small"
          danger
          icon={<DeleteOutlined />}
          onClick={(e) => {
            e.stopPropagation()
            handleSil(row)
          }}
          className="!text-[12px]"
        />
      ),
    },
  ]

  const filtreliData = data.filter(
    (r) =>
      !arama.trim() ||
      [r.kod, r.ad, r.dili, r.telefonKodu].some((v) => v.toLocaleLowerCase('tr-TR').includes(arama.toLocaleLowerCase('tr-TR'))),
  )

  return (
    <div className="!p-3 !h-full !flex !flex-col">
      <Modal
        title={currentRow ? 'Ülke Tanımını Düzenle' : 'Yeni Ülke Tanımı Ekle'}
        open={modalVisible}
        onCancel={closeModal}
        destroyOnHidden
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={closeModal}>İptal</Button>
            <Button type="primary" onClick={handleKaydet}>
              {currentRow ? 'Güncelle' : 'Kaydet'}
            </Button>
          </div>
        }
      >
        <div className="!space-y-3">
          <div className="!flex !gap-3">
            <div className="!w-1/3">
              <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Ülke Kodu</div>
              <Input value={kod} onChange={(e) => setKod(e.target.value)} placeholder="TR" onPressEnter={() => handleKaydet()} />
            </div>
            <div className="!flex-1">
              <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Ülke Adı</div>
              <Input value={ad} onChange={(e) => setAd(e.target.value)} onPressEnter={() => handleKaydet()} />
            </div>
          </div>
          <div className="!flex !gap-3">
            <div className="!flex-1">
              <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Dili</div>
              <Input value={dili} onChange={(e) => setDili(e.target.value)} placeholder="Türkçe" onPressEnter={() => handleKaydet()} />
            </div>
            <div className="!w-1/3">
              <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Kodu</div>
              <Input value={telefonKodu} onChange={(e) => setTelefonKodu(e.target.value)} placeholder="+90" onPressEnter={() => handleKaydet()} />
            </div>
          </div>
          <div className="!flex !items-center !gap-6">
            <div className="!flex !items-center !gap-2">
              <Switch size="small" checked={abUyesi} onChange={setAbUyesi} />
              <span className="!text-[12px]">AB Üyesi</span>
            </div>
            <div className="!flex !items-center !gap-2">
              <Switch size="small" checked={kullanimda} onChange={setKullanimda} />
              <span className="!text-[12px]">Kullanımda</span>
            </div>
          </div>
        </div>
      </Modal>
      <div className="!flex !items-center !gap-2 !mb-3 !flex-shrink-0">
        <Button
          type="primary"
          size="small"
          icon={<PlusOutlined />}
          onClick={() => openModal()}
          className="!text-[12px] !h-7"
        >
          Yeni Ülke Tanımı Ekle
        </Button>
        <Input
          size="small"
          allowClear
          placeholder="Kod, ad, dil veya telefon kodunda ara"
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          className="!w-64"
        />
        <Button size="small" icon={<ReloadOutlined />} onClick={() => load()} className="!text-[12px] !h-7" />
      </div>

      <div className="!bg-white !rounded-sm !flex-1 !overflow-y-auto">
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={filtreliData}
            size="small"
            rowKey="id"
            pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (t) => `${t} kayıt` }}
            locale={{ emptyText: 'Henüz ülke tanımı yok' }}
            onRow={(record) => ({
              onClick: () => handleRowClick(record.id),
            })}
            className="[&_.ant-table-thead>tr>th]:!text-[10px] [&_.ant-table-thead>tr>th]:!font-semibold [&_.ant-table-thead>tr>th]:!text-[#6b7280] [&_.ant-table-thead>tr>th]:!uppercase [&_.ant-table-thead>tr>th]:!bg-[#f9fafb] [&_.ant-table-tbody>tr>td]:!text-[11px] [&_.ant-table-tbody>tr>td]:!py-1.5"
          />
        </Spin>
      </div>
    </div>
  )
}
