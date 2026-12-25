'use client'

import { Input, Button, Table, Tag, Switch, Spin, Modal, Select, App } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useState, useEffect, useRef } from 'react'
import { ilApi, ilceApi, type Il, type Ilce } from '@/lib/il-api'

interface Row {
  key: string
  id: number
  ilId: number
  ilAd: string
  ad: string
  kullanimda: boolean
}

export default function IlceTanimlari() {
  const { message, modal } = App.useApp()
  const [data, setData] = useState<Row[]>([])
  const [iller, setIller] = useState<Il[]>([])
  const [filtreIlId, setFiltreIlId] = useState<number | undefined>(undefined)
  const [loading, setLoading] = useState(false)

  const [modalVisible, setModalVisible] = useState(false)
  const [currentRow, setCurrentRow] = useState<Row | null>(null)
  const [ilId, setIlId] = useState<number | undefined>(undefined)
  const [ad, setAd] = useState('')
  const [kullanimda, setKullanimda] = useState(true)

  const loadIller = async () => {
    try {
      setIller(await ilApi.list())
    } catch {
      setIller([])
    }
  }

  const load = async (ilFilter?: number) => {
    setLoading(true)
    try {
      const list = await ilceApi.list(ilFilter)
      setData(
        list.map((d: Ilce) => ({
          key: String(d.id),
          id: d.id,
          ilId: d.ilId,
          ilAd: d.il
            ? `${d.il.ad}${d.il.ulke && d.il.ulke.kod !== 'TR' ? ` (${d.il.ulke.ad})` : ''}`
            : String(d.ilId),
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
    loadIller()
    load(undefined)
  }, [])

  const openModal = (row?: Row) => {
    setModalVisible(true)
    if (row) {
      setCurrentRow(row)
      setIlId(row.ilId)
      setAd(row.ad)
      setKullanimda(row.kullanimda)
    } else {
      setCurrentRow(null)
      setIlId(filtreIlId)
      setAd('')
      setKullanimda(true)
    }
  }

  const closeModal = () => {
    setModalVisible(false)
    setCurrentRow(null)
    setIlId(undefined)
    setAd('')
    setKullanimda(true)
  }

  const handleKaydet = async () => {
    const temizAd = ad.trim()
    if (ilId === undefined || ilId === null) {
      message.warning('İl seçiniz')
      return
    }
    if (!temizAd) {
      message.warning('İlçe adı giriniz')
      return
    }
    setLoading(true)
    try {
      if (currentRow) {
        await ilceApi.update(currentRow.id, { ilId, ad: temizAd, kullanimda })
        message.success('İlçe tanımı güncellendi')
      } else {
        await ilceApi.create({ ilId, ad: temizAd, kullanimda })
        message.success('İlçe tanımı eklendi')
      }
      await load(filtreIlId)
      closeModal()
    } catch (err: unknown) {
      message.error('Hata: ' + ((err as Error)?.message ?? String(err)))
    } finally {
      setLoading(false)
    }
  }

  const handleSil = (row: Row) => {
    modal.confirm({
      title: 'İlçe Tanımı Sil',
      content: `"${row.ilAd} / ${row.ad}" ilçesini silmek istediğinize emin misiniz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await ilceApi.remove(row.id)
          message.success('İlçe tanımı silindi')
          await load(filtreIlId)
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

  const ilSecenekleri = iller.map((i) => ({
    value: i.id,
    label: `${i.plaka ?? '-'} - ${i.ad}${i.ulke && i.ulke.kod !== 'TR' ? ` (${i.ulke.ad})` : ''}`,
  }))

  const columns: ColumnsType<Row> = [
    {
      title: 'İl',
      dataIndex: 'ilAd',
      key: 'ilAd',
      width: 180,
      render: (text: string) => <span className="!text-[11px] !text-gray-600">{text}</span>,
    },
    {
      title: 'İlçe',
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
        title={currentRow ? 'İlçe Tanımını Düzenle' : 'Yeni İlçe Tanımı Ekle'}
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
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">İl</div>
            <Select
              showSearch
              optionFilterProp="label"
              value={ilId}
              onChange={(v) => setIlId(v)}
              options={ilSecenekleri}
              placeholder="İl seçiniz"
              className="!w-full"
            />
          </div>
          <div>
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">İlçe Adı</div>
            <Input value={ad} onChange={(e) => setAd(e.target.value)} onPressEnter={() => handleKaydet()} />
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
          Yeni İlçe Tanımı Ekle
        </Button>
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="İl filtresi"
          value={filtreIlId}
          onChange={(v) => {
            setFiltreIlId(v)
            load(v)
          }}
          options={ilSecenekleri}
          className="!w-56"
          size="small"
        />
        <Button size="small" icon={<ReloadOutlined />} onClick={() => load(filtreIlId)} className="!text-[12px] !h-7" />
      </div>

      <div className="!bg-white !rounded-sm !flex-1 !overflow-y-auto">
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={data}
            size="small"
            rowKey="id"
            pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (t) => `${t} kayıt` }}
            locale={{ emptyText: 'Henüz ilçe tanımı yok' }}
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
