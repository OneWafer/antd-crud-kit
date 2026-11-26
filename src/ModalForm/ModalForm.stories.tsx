import type { Meta, StoryObj } from '@storybook/react-vite'
import { Alert, Button, Space } from 'antd'
import { useState } from 'react'
import type { ModalFormProps } from './index'
import { ModalForm } from './index'

interface AccountValues {
	nickname: string
	name: string
	bio?: string
}
const fields: ModalFormProps<AccountValues>['fields'] = [
	{ name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] },
	{ name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
	{ name: 'bio', label: '个人简介', widget: 'TextArea', block: true, widgetProps: { rows: 3 } }
]
const sample: AccountValues = { nickname: 'demo', name: '示例用户', bio: '这是一段示例简介。' }

const meta = {
	title: '表单/ModalForm',
	component: ModalForm<AccountValues>,
	parameters: {
		docs: {
			description: {
				component:
					'复用 SchemaForm 的字段配置。values 仅在关闭→打开时初始化，打开期间不会覆盖草稿；异步回填请用 form.setFieldsValue。确认按钮、表单提交按钮和 form.submit 都经校验后调用 onOk。保存、错误、loading 和关闭由调用方管理。'
			}
		}
	}
} satisfies Meta<typeof ModalForm<AccountValues>>
export default meta

type Story = StoryObj<typeof meta>
export const Basic: Story = {
	name: '新建、编辑与失败重试',
	args: { fields, columns: 2, width: 640 },
	render: args => {
		const [open, setOpen] = useState(false)
		const [values, setValues] = useState<AccountValues>()
		const [submitted, setSubmitted] = useState<AccountValues>()
		const [saving, setSaving] = useState(false)
		const [error, setError] = useState<string>()
		const start = (record?: AccountValues) => {
			setValues(record)
			setError(undefined)
			setOpen(true)
		}
		return (
			<>
				<Space>
					<Button type='primary' onClick={() => start()}>
						新建账号
					</Button>
					<Button onClick={() => start(sample)}>编辑账号</Button>
				</Space>
				<p>昵称填写 fail 可模拟保存失败；取消后重开会清理草稿。</p>
				<ModalForm<AccountValues>
					{...args}
					title={values ? '编辑账号' : '新建账号'}
					open={open}
					values={values}
					okText='保存'
					cancelText='取消'
					confirmLoading={saving}
					onCancel={() => {
						if (!saving) setOpen(false)
					}}
					onOk={async value => {
						setSaving(true)
						setError(undefined)
						try {
							await new Promise(resolve => setTimeout(resolve, 150))
							if (value.nickname === 'fail') throw new Error('模拟保存失败，请修改昵称后重试')
							setSubmitted(value)
							setOpen(false)
						} catch (cause) {
							setError(cause instanceof Error ? cause.message : '保存失败')
						} finally {
							setSaving(false)
						}
					}}
				>
					{error && <Alert type='error' showIcon title={error} />}
				</ModalForm>
				{submitted && (
					<section aria-label='提交结果'>
						<pre>{JSON.stringify(submitted, null, 2)}</pre>
					</section>
				)}
			</>
		)
	},
	parameters: {
		docs: {
			source: {
				type: 'code',
				language: 'tsx',
				code: `import { Alert, Button, Space } from 'antd'
import { useState } from 'react'
import type { ModalFormProps } from 'antd-crud-kit'
import { ModalForm } from 'antd-crud-kit'
import 'antd-crud-kit/style.css'

interface Values { nickname: string; name: string; bio?: string }
const fields: ModalFormProps<Values>['fields'] = [
  { name: 'nickname', label: '昵称', widget: 'Input', rules: [{ required: true, message: '请输入昵称' }] },
  { name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
  { name: 'bio', label: '个人简介', widget: 'TextArea', block: true, widgetProps: { rows: 3 } }
]
const sample: Values = { nickname: 'demo', name: '示例用户', bio: '这是一段示例简介。' }
// 演示用模拟保存；实际应用替换成业务 service。
async function saveAccount(value: Values) {
  await new Promise(resolve => setTimeout(resolve, 150))
  if (value.nickname === 'fail') throw new Error('模拟保存失败，请修改昵称后重试')
}
export default function AccountModal() {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<Values>()
  const [submitted, setSubmitted] = useState<Values>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const start = (record?: Values) => {
    setValues(record)
    setError(undefined)
    setOpen(true)
  }
  return <>
    <Space>
      <Button onClick={() => start()}>新建账号</Button>
      <Button onClick={() => start(sample)}>编辑账号</Button>
    </Space>
    <ModalForm<Values> title={values ? '编辑账号' : '新建账号'}
      open={open} values={values} fields={fields} columns={2} width={640}
      okText='保存' cancelText='取消' confirmLoading={saving}
      onCancel={() => { if (!saving) setOpen(false) }}
      onOk={async value => {
        setSaving(true)
        setError(undefined)
        try {
          await saveAccount(value)
          setSubmitted(value)
          setOpen(false)
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : '保存失败')
        } finally {
          setSaving(false)
        }
      }}>
      {error && <Alert type='error' title={error} />}
    </ModalForm>
    {submitted && <pre>{JSON.stringify(submitted, null, 2)}</pre>}
  </>
}`
			}
		}
	}
}
