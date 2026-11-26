import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { InputRef } from 'antd'
import { Form } from 'antd'
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PasswordInput, SchemaForm } from '../../index'

afterEach(() => {
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
})

describe('PasswordInput 密码输入与生成', () => {
	it('ref 转发到底层输入框，可直接聚焦', () => {
		const ref = createRef<InputRef>()
		render(<PasswordInput ref={ref} aria-label='密码' />)
		act(() => ref.current?.focus())
		expect(document.activeElement).toBe(screen.getByLabelText('密码'))
	})

	it.each([3, 8, 24])('使用 Web Crypto 生成 %s 位密码，始终包含字母、数字和符号', length => {
		const random = vi.spyOn(globalThis.crypto, 'getRandomValues')
		const { container } = render(<PasswordInput length={length} aria-label='密码' />)
		const input = screen.getByLabelText('密码') as HTMLInputElement
		for (let index = 0; index < 5; index++) {
			fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
			expect(input.value).toHaveLength(length)
			expect(input.value).toMatch(/^[A-Za-z0-9!@#]+$/)
			expect(input.value).toMatch(/[A-Za-z]/)
			expect(input.value).toMatch(/[0-9]/)
			expect(input.value).toMatch(/[!@#]/)
		}
		expect(random).toHaveBeenCalled()
		expect(container.querySelector('.crud-kit-password-input')).not.toBeNull()
		expect(input.type).toBe('password')
	})

	it('拒绝采样边界后仍可完成生成', () => {
		let calls = 0
		const fill: Crypto['getRandomValues'] = array => {
			if (array instanceof Uint32Array) array[0] = calls++ === 0 ? 0xffff_ffff : 0
			return array
		}
		vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(fill)
		render(<PasswordInput aria-label='密码' />)
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		const password = (screen.getByLabelText('密码') as HTMLInputElement).value
		expect(password).toHaveLength(8)
		expect(password).toMatch(/[A-Za-z]/)
		expect(password).toMatch(/[0-9]/)
		expect(password).toMatch(/[!@#]/)
		expect(calls).toBeGreaterThan(15)
	})

	it('受控值等待父组件更新，手动输入仍通过 onChange 返回字符串', () => {
		const onChange = vi.fn()
		const { rerender } = render(<PasswordInput value='原值' onChange={onChange} aria-label='密码' />)
		const input = screen.getByLabelText('密码') as HTMLInputElement
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		expect(input.value).toBe('原值')
		expect(onChange).toHaveBeenCalledTimes(1)
		const generated = onChange.mock.calls[0][0]
		rerender(<PasswordInput value={generated} onChange={onChange} aria-label='密码' />)
		expect(input.value).toBe(generated)
		fireEvent.change(input, { target: { value: '手动输入' } })
		expect(onChange).toHaveBeenLastCalledWith('手动输入')
	})

	it('内置 widget 的生成不自动提交，校验、保存和重置使用 Form 的同一值', async () => {
		const onFinish = vi.fn()
		const { container } = render(
			<SchemaForm
				initialValues={{ password: '' }}
				fields={[
					{ name: 'password', label: '密码', widget: 'PasswordInput', rules: [{ required: true, message: '密码必填' }] }
				]}
				onFinish={onFinish}
			>
				<button type='submit'>提交密码</button>
				<button type='reset'>重置密码</button>
			</SchemaForm>
		)
		fireEvent.click(screen.getByRole('button', { name: '提交密码' }))
		await screen.findByText('密码必填')
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		const input = screen.getByLabelText('密码') as HTMLInputElement
		const password = input.value
		expect(password).toHaveLength(8)
		expect(onFinish).not.toHaveBeenCalled()
		fireEvent.click(screen.getByRole('button', { name: '提交密码' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ password }))
		fireEvent.reset(container.querySelector('form') as HTMLFormElement)
		await waitFor(() => expect((screen.getByLabelText('密码') as HTMLInputElement).value).toBe(''))
	})

	it('继承 Form 禁用状态，readOnly 时也不能生成', () => {
		const random = vi.spyOn(globalThis.crypto, 'getRandomValues')
		const { rerender } = render(
			<Form disabled>
				<PasswordInput aria-label='密码' />
			</Form>
		)
		expect((screen.getByLabelText('密码') as HTMLInputElement).disabled).toBe(true)
		expect((screen.getByRole('button', { name: /生\s*成/ }) as HTMLButtonElement).disabled).toBe(true)
		rerender(<PasswordInput readOnly aria-label='密码' />)
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		expect(random).not.toHaveBeenCalled()
	})

	it('安全随机源不可用时禁用生成，但仍可手动输入', () => {
		vi.stubGlobal('crypto', undefined)
		const onChange = vi.fn()
		render(<PasswordInput onChange={onChange} aria-label='密码' />)
		const generate = screen.getByRole('button', { name: /生\s*成/ }) as HTMLButtonElement
		expect(generate.disabled).toBe(true)
		expect(generate.title).toContain('Web Crypto')
		fireEvent.change(screen.getByLabelText('密码'), { target: { value: '手动值' } })
		expect(onChange).toHaveBeenCalledWith('手动值')
	})

	it.each([0, 2, 3.5, Number.NaN, Number.POSITIVE_INFINITY])('拒绝无效密码长度 %s', length => {
		expect(() => render(<PasswordInput length={length} />)).toThrow(RangeError)
	})
})
