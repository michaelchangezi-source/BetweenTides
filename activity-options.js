// One catalogue for both independent-activity menus and save validation.
export const ACTIVITY_STANCES=Object.freeze([
 ['stand','站立'],['wallSupport','雙手撐牆伸展（髖部後移）'],
 ['longSit','L 形坐地（上身直立、雙腳前伸）'],['lotus','蓮花坐姿（雙腿盤坐）'],['seated','屈膝坐姿'],['lying','躺下'],
 ['kneeling','雙手及雙膝支撐'],['kneelSit','跪坐'],['crouch','蹲低'],
 ['crouchLight','輕幅屈膝'],['crouchFast','快速屈膝'],['crouchDeep','深幅屈膝'],['crouchUltra','超深幅屈膝'],
 ['crouchWide','低位寬蹲'],['crouchWideUltra','超低位寬蹲']
]);
export const ACTIVITY_MOTIONS=Object.freeze([
 ['still','保持原位'],['vertical','上下移動（慢）'],['verticalFast','上下移動（快）'],
 ['deep','大幅度屈膝'],['ultra','超大幅屈膝'],['forward','前後移動（慢）'],['forwardFast','前後移動（快）'],
 ['headForwardWide','頭頸大幅前後移動'],['lateral','持續左右移動']
]);
export const ACTIVITY_HANDS=Object.freeze([
 ['idle','放低手'],['wash','雙手輕揉頭部'],['scrub','刷洗自己前臂'],
 ['reachNear','雙手向前（近）'],['reach','雙手向前（中）'],['reachFar','雙手向前（遠）']
]);
export const activityValues=options=>options.map(([value])=>value);
export const stanceMotion=Object.freeze({crouchLight:'vertical',crouchFast:'verticalFast',crouchDeep:'deep',crouchUltra:'ultra'});

export const ACTIVITY_KNEES=Object.freeze([['none','原位'],['light','輕屈'],['deep','深屈'],['ultra','大幅屈膝']]);
