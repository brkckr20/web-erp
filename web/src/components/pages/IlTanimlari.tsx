'use client'

import { Input, InputNumber, Button, Table, Tag, Switch, Spin, Modal, App } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useState, useEffect, useRef } from 'react'
import { ilApi, type Il } from '@/lib/il-api'

interface Row {
  key: string
  id: number
  ad: string
  kullanimda: boolean
}

export default function IlTanimlari() {
  const { message, modal } = App.useApp()
  const [data, setData] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)

  const [modalVisible, setModalVisible] = useState(false)
  const [currentRow, setCurrentRow] = useState<Row | null>(null)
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
  }, [])

  const openModal = (row?: Row) => {
    setModalVisible(true)
    if (row) {
      setCurrentRow(row)
      setPlaka(row.id)
      setAd(row.ad)
      setKullanimda(row.kullanimda)
    } else {
      setCurrentRow(null)
      setPlaka(null)
      setAd('')
      setKullanimda(true)
    }
  }

  const closeModal = () => {
    setModalVisible(false)
    setCurrentRow(null)
    setPlaka(null)
    setAd('')
    setKullanimda(true)
  }

  const handleKaydet = async () => {
    const temizAd = ad.trim()
    if (!currentRow && (plaka === null || plaka === undefined)) {
      message.warning('Plaka kodu giriniz')
      return
    }
    if (!temizAd) {
      message.warning('İl adı giriniz')
      return
    }
    setLoading(true)
    try {
      if (currentRow) {
        await ilApi.update(currentRow.id, { ad: temizAd, kullanimda })
        message.success('İl tanımı güncellendi')
      } else {
        await ilApi.create({ id: Number(plaka), ad: temizAd, kullanimda })
        message.success('İl tanımı eklendi')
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
      title: 'İl Tanımı Sil',
      content: `"${row.ad}" ilini silmek istediğinize emin misiniz?`,
      okText: 'Evet, Sil',
      cancelText: 'İptal',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await ilApi.remove(row.id)
          message.success('İl tanımı silindi')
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
      title: 'Plaka',
      dataIndex: 'id',
      key: 'id',
      width: 90,
      render: (val: number) => <span className="!text-[11px] !font-medium">{val}</span>,
    },
    {
      title: 'İl',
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
        title={currentRow ? 'İl Tanımını Düzenle' : 'Yeni İl Tanımı Ekle'}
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
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">Plaka Kodu</div>
            <InputNumber
              min={1}
              max={999}
              value={plaka}
              disabled={!!currentRow}
              onChange={(v) => setPlaka(v === null ? null : Number(v))}
              className="!w-full"
            />
          </div>
          <div>
            <div className="!text-[11px] !font-semibold !text-gray-600 !mb-1">İl Adı</div>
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
          Yeni İl Tanımı Ekle
        </Button>
        <Button size="small" icon={<ReloadOutlined />} onClick={load} className="!text-[12px] !h-7" />
      </div>

      <div className="!bg-white !rounded-sm !flex-1 !overflow-y-auto">
        <Spin spinning={loading}>
          <Table
            columns={columns}
            dataSource={data}
            size="small"
            rowKey="id"
            pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (t) => `${t} kayıt` }}
            locale={{ emptyText: 'Henüz il tanımı yok' }}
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
