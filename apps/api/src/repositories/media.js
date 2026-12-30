export const roomTypeName = 'select name from room_types where id=@type'

export const addImage = 'insert room_images(room_type_id,url,alt) values(@type,@url,@alt)'
