/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import RecordActionMenu, { CursorTooltip, isInteractiveClick, recordActionHint } from './RecordActionMenu';

describe('RecordActionMenu', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('builds the hover hint from the allowed actions', () => {
    expect(recordActionHint({ canEdit: true, canDelete: true })).toBe('คลิกเพื่อดู/แก้ไข/ลบ');
    expect(recordActionHint({ canEdit: true, canDelete: false })).toBe('คลิกเพื่อดู/แก้ไข');
    expect(recordActionHint({})).toBe('คลิกเพื่อดู');
  });

  it('treats clicks on buttons, links and inputs inside a row as control clicks', () => {
    document.body.innerHTML = '<table><tr><td id="plain">x</td>'
      + '<td><button><span id="icon">i</span></button></td></tr></table>';
    expect(isInteractiveClick({ target: document.getElementById('plain') })).toBe(false);
    expect(isInteractiveClick({ target: document.getElementById('icon') })).toBe(true);
    document.body.innerHTML = '<span data-row-control><button disabled></button></span>';
    expect(isInteractiveClick({ target: document.querySelector('span') })).toBe(true);
  });

  it('shows only the given actions and closes before running the chosen one', () => {
    const onClose = jest.fn();
    const onView = jest.fn();
    const onDelete = jest.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <RecordActionMenu
          position={{ top: 10, left: 10 }}
          onClose={onClose}
          onView={onView}
          onDelete={onDelete}
        />,
        container
      );
    });
    const items = Array.from(document.querySelectorAll('[role="menuitem"]'));
    expect(items.map((item) => item.textContent)).toEqual(['ดูรายละเอียด', 'ลบ']);
    act(() => { items[1].click(); });
    expect(onClose).toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalled();
    expect(onView).not.toHaveBeenCalled();
    ReactDOM.unmountComponentAtNode(container);
  });

  it('hides the row hint while the pointer is over a control in the row', () => {
    jest.useFakeTimers();
    const container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <CursorTooltip title="คลิกเพื่อดู">
          <div id="row">
            <span id="cell">x</span>
            <button type="button" id="qr">QR</button>
          </div>
        </CursorTooltip>,
        container
      );
    });
    const hover = (id) => act(() => {
      const target = document.getElementById(id);
      Simulate.mouseOver(document.getElementById('row'), { target });
      Simulate.mouseMove(document.getElementById('row'), { target, clientX: 5, clientY: 5 });
      jest.runAllTimers();
    });
    hover('cell');
    expect(document.body.textContent).toContain('คลิกเพื่อดู');
    hover('qr');
    jest.runAllTimers();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    jest.useRealTimers();
  });
});
