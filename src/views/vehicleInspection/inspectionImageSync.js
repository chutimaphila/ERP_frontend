import { deleteInspectionImage, uploadInspectionImage } from 'src/services/vehicleInspectionRecordService';

/**
 * After an entry is saved: delete saved images the user removed, then upload new ones one by one.
 * additionIds is the server's id list in the same order as additions.
 * originalImageIds: ids loaded with the entry being edited ([] for a new entry).
 * Never throws: the entry is already saved, so the caller only reports how many images failed.
 */
export default async function syncInspectionImages({
  inspectionId, results, additions, additionIds, originalImageIds
}, csrfToken) {
  const failedItems = Object.keys(results || {})
    .filter((itemNo) => results[itemNo].result === 'FAIL')
    .map((itemNo) => ({ itemNo: Number(itemNo), attachments: results[itemNo].attachments || [] }));
  const targets = failedItems.concat((additions || []).map((addition, index) => ({
    additionId: additionIds[index], attachments: addition.attachments || []
  })));
  const keptIds = new Set();
  const uploads = [];
  // items that pass on a correction keep their evidence photos (the form clears removed ones)
  Object.values(results || {}).forEach((answer) => (answer.attachments || [])
    .filter((attachment) => attachment.serverId)
    .forEach((attachment) => keptIds.add(attachment.serverId)));
  targets.forEach(({ attachments, ...target }) => attachments.forEach((attachment) => {
    if (attachment.serverId) keptIds.add(attachment.serverId);
    else uploads.push({ ...target, blob: attachment.blob });
  }));

  let failed = 0;
  const run = (queue, task, isDelete) => queue.then(async () => {
    try {
      await task();
    } catch (error) {
      // a delete may 404: the server already dropped it (item now PASS or Addition removed)
      if (!(isDelete && error.code === 'NOT_FOUND')) failed += 1;
    }
  });
  let queue = Promise.resolve();
  (originalImageIds || []).filter((id) => !keptIds.has(id)).forEach((id) => {
    queue = run(queue, () => deleteInspectionImage(id, csrfToken), true);
  });
  uploads.forEach((upload) => {
    queue = run(queue, () => uploadInspectionImage({ inspectionId, ...upload }, csrfToken), false);
  });
  await queue;
  return { failed };
}
