'use client'

import { Input, InputNumber, Button, Table, Tag, Switch, Spin, Modal, Select, App } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useState, useEffect, useRef } from 'react'
import { ilApi, type Il } from '@/lib/il-api'
import { ulkeApi, type Ulke } from '@/lib/ulke-api'

interface Row {
  key: string
  id: number
  ulkeId: number
  ulkeAd: string
  plaka: number | null
  ad: string
  kullanimda: boolean
}

export default function IlTanimlari() {
  const { message, modal } = App.useApp()
  const [data, setData] = useState<Row[]>([])
  const [ulkeler, setUlkeler] = useState<Ulke[]>([])
  const [filtreUlkeId, setFiltreUlkeId] = useState<number | undefined>(undefined)
  const [loading, setLoading] = useState(false)

  const [modalVisible, setModalVisible] = useState(false)
  const [currentRow, setCurrentRow] = useState<Row | null>(null)
  const [ulkeId, setUlkeId] = useState<number | undefined>(undefined)
  const [plaka, setPlaka] = useState<number | null>(null)
  const [ad, setAd] = useState('')
  const [kullanimda, setKullanimda] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const list = await ilApi.list()
      setData(
        list.map((d: Il) => ({
          key: String(d.id),
          id: d.id,
          ulkeId: d.ulkeId,
          ulkeAd: d.ulke?.ad ?? String(d.ulkeId),
          plaka: d.plaka,
          ad: d.ad,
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
    ulkeApi.list().then(setUlkeler).catch(() => setUlkeler([]))
  }, [])

  const openModal = (row?: Row) => {
    setModalVisible(true)
    if (row) {
      setCurrentRow(row)
      setUlkeId(row.ulkeId)
      setPlaka(row.plaka)
      setAd(row.ad)
      setKullanimda(row.kullanimda)
    } else {
      setCurrentRow(null)
      setUlkeId(ulkeler.find((u) => u.kod === 'TR')?.id)
      setPlaka(null)
      setAd('')
      setKullanimda(true)
    }
  }

  const closeModal = () => {
    setModalVisible(false)
    setCurrentRow(null)
    setUlkeId(undefined)
    setPlaka(null)
    setAd('')
    setKullanimda(true)
  }

  const handleKaydet = async () => {
    const temizAd = ad.trim()
    if (ulkeId === undefined || ulkeId === null) {
      message.warning('Ülke seçiniz')
      return
    }
    if (!temizAd) {
      message.warning('Şehir adı giriniz')
      return
    }
    setLoading(true)
    try {
      if (currentRow) {
        await ilApi.update(currentRow.id, { ulkeId, ad: temizAd, plaka: plaka ?? null, kullanimda })
        message.success('Şehir tanımı güncellendi')
      } else {
        await ilApi.create({ ulkeId, ad: temizAd, plaka: plaka ?? null, kullanimda })
        message.success('Şehir tanımı eklendi')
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
      title: 'Şehir Tanımı Sil',
      content: `"${row.ulkeAd} / ${row.ad}" şehrinı silmek istediğinize emin misiniz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await ilApi.remove(row.id)
          message.success('Şehir tanımı silindi')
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
      title: 'Ülke',
      dataIndex: 'ulkeAd',
      key: 'ulkeAd',
      width: 130,
      render: (text: string) => <span className="!text-[11px] !text-gray-600">{text}</span>,
    },
    {
      title: 'Plaka',
      dataIndex: 'plaka',
      key: 'plaka',
      width: 70,
      render: (val: number | null) => (
        <span className="!text-[11px] !font-medium">{val ?? '-'}</span>
      ),
    },
    {
      title: 'Şehir',
      dataIndex: 'ad',
      key: 'ad',
      render: (text: string, row) => (
        <span className="!text-[11px] !font-medium !text-[#f57c00]" onDoubleClick={() => openModal(row)}>
          {text}
        </span>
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

  return (
    <div className="!p-3 !h-full !flex !flex-col">
      <Modal
        title={currentRow ? 'Şehir Tanımını Düzenle' : 'Yeni Şehir Tanımı Ekle'}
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
          <div>
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Ülke</div>
            <Select
              size="small"
              showSearch
              optionFilterProp="label"
              placeholder="Ülke seçiniz"
              value={ulkeId}
              onChange={(v) => setUlkeId(v)}
              options={ulkeler.map((u) => ({ value: u.id, label: `${u.ad} (${u.kod})` }))}
              className="!w-full"
            />
          </div>
          <div>
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Şehir Adı</div>
            <Input value={ad} onChange={(e) => setAd(e.target.value)} onPressEnter={() => handleKaydet()} />
          </div>
          <div>
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">
              Plaka Kodu <span className="!font-normal !text-gray-400">(opsiyonel, yalnızca Türkiye 1-81)</span>
            </div>
            <InputNumber
              min={1}
              max={81}
              value={plaka}
              placeholder="Boş bırakılabilir"
              onChange={(v) => setPlaka(v === null ? null : Number(v))}
              className="!w-full"
            />
          </div>
          <div className="!flex !items-center !gap-2">
            <Switch size="small" checked={kullanimda} onChange={setKullanimda} />
            <span className="!text-[12px]">Kullanımda</span>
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
          Yeni Şehir Tanımı Ekle
        </Button>
        <Select
          size="small"
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Ülkeye göre filtrele"
          value={filtreUlkeId}
          onChange={(v) => setFiltreUlkeId(v)}
          options={ulkeler.map((u) => ({ value: u.id, label: `${u.ad} (${u.kod})` }))}
          className="!w-52 !text-[12px]"
        />
        <Button size="small" icon={<ReloadOutlined />} onClick={load} className="!text-[12px] !h-7" />
      </div>

      <div className="!bg-white !rounded-sm !flex-1 !overflow-y-auto">
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={filtreUlkeId === undefined ? data : data.filter((r) => r.ulkeId === filtreUlkeId)}
            size="small"
            rowKey="id"
            pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (t) => `${t} kayıt` }}
            locale={{ emptyText: 'Henüz şehir tanımı yok' }}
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
